import React from 'react';
import BrowserFrame from './components/BrowserFrame';

const App: React.FC = () => {
  return (
    <div className="h-screen w-screen bg-gray-900 flex flex-col antialiased">
      <BrowserFrame />
    </div>
  );
};

export default App;
