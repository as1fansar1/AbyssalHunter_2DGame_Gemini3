import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameState, Entity, EntityType, Vector, Particle, GameStats } from '../types';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PLAYER_SPEED, MISSILE_SPEED, SHARK_SPEED_MIN, SHARK_SPEED_MAX, TURTLE_SPEED, SPAWN_RATE_SHARK, SPAWN_RATE_TURTLE, COLORS, KEYS } from '../constants';
import { generateMissionBriefing, generateAfterActionReport } from '../services/geminiService';

const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState(0);
  const [missionData, setMissionData] = useState<{ title: string; briefing: string } | null>(null);
  const [aar, setAar] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // Mutable game state (refs for performance in game loop)
  const playerRef = useRef<Entity>({
    id: 'player', type: EntityType.PLAYER, position: { x: 50, y: CANVAS_HEIGHT / 2 }, velocity: { x: 0, y: 0 }, width: 60, height: 30, active: true
  });
  const entitiesRef = useRef<Entity[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const lastShotTime = useRef(0);
  const statsRef = useRef<GameStats>({ score: 0, sharksKilled: 0, turtlesSaved: 0, survivalTime: 0 });
  const frameRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);

  // --- Initialization ---
  useEffect(() => {
    const initMission = async () => {
        setLoading(true);
        const data = await generateMissionBriefing();
        setMissionData(data);
        setLoading(false);
    };
    initMission();
  }, []);

  const startGame = () => {
    setGameState(GameState.PLAYING);
    setScore(0);
    setAar("");
    // Reset entities
    playerRef.current.position = { x: 50, y: CANVAS_HEIGHT / 2 };
    playerRef.current.active = true;
    entitiesRef.current = [];
    particlesRef.current = [];
    statsRef.current = { score: 0, sharksKilled: 0, turtlesSaved: 0, survivalTime: 0 };
    startTimeRef.current = Date.now();
  };

  // --- Input Handling ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysPressed.current[e.key] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysPressed.current[e.key] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // --- Helpers ---
  const spawnEntity = (type: EntityType) => {
    const y = Math.random() * (CANVAS_HEIGHT - 60) + 30;
    const speed = type === EntityType.SHARK
      ? -(Math.random() * (SHARK_SPEED_MAX - SHARK_SPEED_MIN) + SHARK_SPEED_MIN)
      : -TURTLE_SPEED;
    
    entitiesRef.current.push({
      id: Math.random().toString(36).substr(2, 9),
      type,
      position: { x: CANVAS_WIDTH + 50, y },
      velocity: { x: speed, y: 0 },
      width: type === EntityType.SHARK ? 80 : 60,
      height: type === EntityType.SHARK ? 40 : 40,
      active: true,
      frame: 0
    });
  };

  const createExplosion = (x: number, y: number, color: string) => {
    for (let i = 0; i < 10; i++) {
      particlesRef.current.push({
        id: Math.random().toString(),
        type: EntityType.EXPLOSION,
        position: { x, y },
        velocity: { x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 5 },
        width: Math.random() * 5 + 2,
        height: Math.random() * 5 + 2,
        active: true,
        life: 1.0,
        maxLife: 1.0,
        color
      });
    }
  };

  const createBubble = (x: number, y: number) => {
      particlesRef.current.push({
        id: Math.random().toString(),
        type: EntityType.BUBBLE,
        position: { x, y },
        velocity: { x: -1, y: -Math.random() * 2 },
        width: 3,
        height: 3,
        active: true,
        life: 2.0,
        maxLife: 2.0,
        color: 'rgba(255, 255, 255, 0.4)'
      });
  };

  const checkCollision = (a: Entity, b: Entity) => {
    return (
      a.position.x < b.position.x + b.width &&
      a.position.x + a.width > b.position.x &&
      a.position.y < b.position.y + b.height &&
      a.position.y + a.height > b.position.y
    );
  };

  const endGame = useCallback(async (cause: string) => {
    setGameState(GameState.GAME_OVER);
    statsRef.current.survivalTime = Math.floor((Date.now() - startTimeRef.current) / 1000);
    setLoading(true);
    const report = await generateAfterActionReport(statsRef.current, cause);
    setAar(report);
    setLoading(false);
  }, []);

  // --- Game Loop ---
  useEffect(() => {
    if (gameState !== GameState.PLAYING) return;

    let animationId: number;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    const loop = () => {
      if (!canvas || !ctx) return;
      frameRef.current++;

      // 1. Update State
      
      // Player Movement
      const player = playerRef.current;
      if (keysPressed.current[KEYS.UP]) player.position.y -= PLAYER_SPEED;
      if (keysPressed.current[KEYS.DOWN]) player.position.y += PLAYER_SPEED;
      if (keysPressed.current[KEYS.LEFT]) player.position.x -= PLAYER_SPEED;
      if (keysPressed.current[KEYS.RIGHT]) player.position.x += PLAYER_SPEED;

      // Clamp Player
      player.position.x = Math.max(0, Math.min(player.position.x, CANVAS_WIDTH - player.width));
      player.position.y = Math.max(0, Math.min(player.position.y, CANVAS_HEIGHT - player.height));

      // Bubble trail
      if (frameRef.current % 5 === 0) {
        createBubble(player.position.x, player.position.y + player.height / 2);
      }

      // Shooting
      if (keysPressed.current[KEYS.SPACE]) {
        const now = Date.now();
        if (now - lastShotTime.current > 300) { // 300ms cooldown
          entitiesRef.current.push({
            id: 'missile-' + now,
            type: EntityType.MISSILE,
            position: { x: player.position.x + player.width, y: player.position.y + player.height / 2 - 5 },
            velocity: { x: MISSILE_SPEED, y: 0 },
            width: 20,
            height: 10,
            active: true
          });
          lastShotTime.current = now;
        }
      }

      // Spawning
      if (Math.random() < SPAWN_RATE_SHARK) spawnEntity(EntityType.SHARK);
      if (Math.random() < SPAWN_RATE_TURTLE) spawnEntity(EntityType.TURTLE);

      // Update Entities & Collision
      entitiesRef.current.forEach(entity => {
        entity.position.x += entity.velocity.x;
        entity.position.y += entity.velocity.y;

        // Cleanup off-screen
        if (entity.position.x < -100 || entity.position.x > CANVAS_WIDTH + 100) {
            entity.active = false;
            if(entity.type === EntityType.TURTLE && entity.position.x < 0) {
                statsRef.current.turtlesSaved++;
                setScore(s => s + 10); // Points for saving turtles
            }
        }

        // Collision with Player
        if (entity.active && (entity.type === EntityType.SHARK || entity.type === EntityType.TURTLE)) {
            if (checkCollision(player, entity)) {
                createExplosion(player.position.x, player.position.y, COLORS.SUBMARINE);
                endGame(entity.type === EntityType.SHARK ? "Eaten by a Shark" : "Crashed into a Turtle");
            }
        }
      });

      // Missile vs Enemy Collision
      entitiesRef.current.forEach(missile => {
          if (missile.type === EntityType.MISSILE && missile.active) {
              entitiesRef.current.forEach(target => {
                  if (target.active && target.type === EntityType.SHARK && checkCollision(missile, target)) {
                      missile.active = false;
                      target.active = false;
                      createExplosion(target.position.x, target.position.y, COLORS.SHARK);
                      statsRef.current.sharksKilled++;
                      statsRef.current.score += 100;
                      setScore(statsRef.current.score);
                  }
                  // Hitting a turtle penalty
                  if (target.active && target.type === EntityType.TURTLE && checkCollision(missile, target)) {
                      missile.active = false;
                      target.active = false; // RIP turtle
                      createExplosion(target.position.x, target.position.y, COLORS.TURTLE_SHELL);
                      statsRef.current.score -= 200;
                      setScore(statsRef.current.score);
                  }
              });
          }
      });

      // Update Particles
      particlesRef.current.forEach(p => {
          p.position.x += p.velocity.x;
          p.position.y += p.velocity.y;
          p.life -= 0.02;
          if (p.life <= 0) p.active = false;
      });

      // Filter dead entities
      entitiesRef.current = entitiesRef.current.filter(e => e.active);
      particlesRef.current = particlesRef.current.filter(p => p.active);

      // 2. Render
      
      // Clear
      const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      gradient.addColorStop(0, COLORS.WATER_BG_TOP);
      gradient.addColorStop(1, COLORS.WATER_BG_BOTTOM);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw Particles (Bubbles/Explosions)
      particlesRef.current.forEach(p => {
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.position.x, p.position.y, p.width, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1.0;
      });

      // Draw Player
      ctx.fillStyle = COLORS.SUBMARINE;
      // Main body
      ctx.beginPath();
      ctx.ellipse(player.position.x + player.width/2, player.position.y + player.height/2, player.width/2, player.height/2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Periscope
      ctx.fillStyle = COLORS.SUBMARINE_DETAIL;
      ctx.fillRect(player.position.x + player.width/2 - 5, player.position.y - 10, 10, 20);
      ctx.fillRect(player.position.x + player.width/2 - 5, player.position.y - 10, 20, 5);
      // Propeller
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(player.position.x - 5, player.position.y + player.height/2 - 5, 5, 10);


      // Draw Entities
      entitiesRef.current.forEach(e => {
        if (e.type === EntityType.MISSILE) {
            ctx.fillStyle = COLORS.MISSILE;
            ctx.fillRect(e.position.x, e.position.y, e.width, e.height);
            // Trail
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fillRect(e.position.x - 10, e.position.y + 2, 10, e.height - 4);
        } else if (e.type === EntityType.SHARK) {
            ctx.fillStyle = COLORS.SHARK;
            // Body
            ctx.beginPath();
            ctx.moveTo(e.position.x + e.width, e.position.y + e.height/2);
            ctx.quadraticCurveTo(e.position.x + e.width/2, e.position.y - 10, e.position.x, e.position.y + e.height/2);
            ctx.quadraticCurveTo(e.position.x + e.width/2, e.position.y + e.height + 10, e.position.x + e.width, e.position.y + e.height/2);
            ctx.fill();
            // Fin
            ctx.fillStyle = COLORS.SHARK_FIN;
            ctx.beginPath();
            ctx.moveTo(e.position.x + e.width/1.5, e.position.y + e.height/4);
            ctx.lineTo(e.position.x + e.width/2, e.position.y - 15);
            ctx.lineTo(e.position.x + e.width/2.5, e.position.y + e.height/4);
            ctx.fill();
            // Eye
            ctx.fillStyle = 'white';
            ctx.beginPath();
            ctx.arc(e.position.x + 10, e.position.y + e.height/2 - 5, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'black';
            ctx.beginPath();
            ctx.arc(e.position.x + 9, e.position.y + e.height/2 - 5, 1, 0, Math.PI * 2);
            ctx.fill();
        } else if (e.type === EntityType.TURTLE) {
            ctx.fillStyle = COLORS.TURTLE_SHELL;
            // Shell
            ctx.beginPath();
            ctx.arc(e.position.x + e.width/2, e.position.y + e.height/2, e.width/2, 0, Math.PI * 2);
            ctx.fill();
            // Head
            ctx.fillStyle = COLORS.TURTLE_BODY;
            ctx.beginPath();
            ctx.arc(e.position.x, e.position.y + e.height/2, 10, 0, Math.PI * 2);
            ctx.fill();
            // Flippers
            ctx.fillRect(e.position.x + 10, e.position.y - 5, 10, 5);
            ctx.fillRect(e.position.x + 10, e.position.y + e.height, 10, 5);
            ctx.fillRect(e.position.x + 40, e.position.y - 5, 10, 5);
            ctx.fillRect(e.position.x + 40, e.position.y + e.height, 10, 5);
        }
      });

      animationId = requestAnimationFrame(loop);
    };

    animationId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationId);
  }, [gameState, endGame]);

  // --- Render UI ---
  return (
    <div className="relative w-full h-screen flex items-center justify-center bg-gray-900">
      <div className="relative border-4 border-slate-700 shadow-2xl shadow-blue-900 rounded-lg overflow-hidden">
        
        <canvas 
          ref={canvasRef} 
          width={CANVAS_WIDTH} 
          height={CANVAS_HEIGHT}
          className="bg-blue-900 block"
        />

        {/* HUD */}
        {gameState === GameState.PLAYING && (
            <div className="absolute top-4 left-4 right-4 flex justify-between text-white arcade-font text-sm pointer-events-none">
                <div className="bg-slate-800/80 p-2 rounded border border-slate-600">
                    SCORE: <span className="text-yellow-400">{score}</span>
                </div>
                <div className="bg-slate-800/80 p-2 rounded border border-slate-600 text-red-400">
                   ENEMY ALERT
                </div>
            </div>
        )}

        {/* Start Screen */}
        {gameState === GameState.START && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white z-10 p-8 text-center">
                <h1 className="text-4xl md:text-6xl font-bold mb-4 tracking-tighter text-blue-400 font-[Rajdhani]">ABYSSAL HUNTER</h1>
                
                {loading ? (
                    <div className="text-yellow-400 animate-pulse">Establishing Uplink with Command...</div>
                ) : (
                    <>
                        <div className="bg-slate-800 p-6 rounded-lg border border-slate-600 max-w-md w-full mb-8 shadow-lg">
                            <h2 className="text-xl text-yellow-500 mb-2 arcade-font text-xs uppercase tracking-widest border-b border-slate-600 pb-2">
                                {missionData?.title || "MISSION BRIEFING"}
                            </h2>
                            <p className="text-gray-300 font-mono text-sm leading-relaxed">
                                {missionData?.briefing || "Welcome Pilot. Systems Nominal. Destroy targets."}
                            </p>
                        </div>
                        
                        <div className="flex gap-4 text-xs text-gray-400 mb-8 font-mono">
                            <div className="flex items-center gap-2"><span className="border p-1 rounded px-2 bg-slate-700">ARROWS</span> MOVE</div>
                            <div className="flex items-center gap-2"><span className="border p-1 rounded px-2 bg-slate-700">SPACE</span> FIRE</div>
                        </div>

                        <button 
                            onClick={startGame}
                            className="px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded arcade-font text-xs shadow-[0_0_15px_rgba(37,99,235,0.5)] transition-all transform hover:scale-105 active:scale-95"
                        >
                            INITIATE DIVE
                        </button>
                    </>
                )}
            </div>
        )}

        {/* Game Over Screen */}
        {gameState === GameState.GAME_OVER && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-900/90 text-white z-10 p-8 text-center backdrop-blur-sm">
                <h2 className="text-4xl font-bold mb-2 text-red-500 arcade-font">CRITICAL FAILURE</h2>
                <div className="text-2xl mb-6">FINAL SCORE: {score}</div>

                {loading ? (
                     <div className="text-yellow-400 animate-pulse text-sm font-mono">Decoding Black Box Data...</div>
                ) : (
                    <div className="bg-black/40 p-4 rounded border border-red-500/30 max-w-md mb-8">
                         <h3 className="text-xs text-red-400 mb-1 uppercase tracking-widest">After Action Report</h3>
                         <p className="text-gray-300 italic font-mono text-sm">"{aar}"</p>
                    </div>
                )}

                <button 
                    onClick={startGame}
                    className="px-6 py-3 bg-white text-red-900 hover:bg-gray-200 font-bold rounded arcade-font text-xs"
                >
                    RETRY MISSION
                </button>
            </div>
        )}
      </div>
      <div className="absolute bottom-4 text-slate-500 text-xs font-mono">
         SUBMARINE CLASS: GEMINI-2.5 // FL-SH PROTOCOL
      </div>
    </div>
  );
};

export default GameCanvas;