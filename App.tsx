import React from 'react';
import GameCanvas from './components/GameCanvas';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <GameCanvas />
    </div>
  );
};

export default App;