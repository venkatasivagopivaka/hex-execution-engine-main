import React from 'react';

export default function StackVisualizer({ stack }: { stack: string[] }) {
  return (
    <div className="flex flex-col bg-black border border-gray-800 rounded-xl p-5 h-full shadow-[0_0_30px_rgba(34,197,94,0.05)]">
      <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-800">
        <h2 className="text-sm font-bold text-green-500 font-mono tracking-[0.2em] flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
          LIFO_STACK
        </h2>
        <div className="text-xs font-mono text-gray-500">DEPTH: {stack.length} / 1024</div>
      </div>
      
      <div className="flex-1 overflow-y-auto space-y-2 flex flex-col-reverse custom-scrollbar pr-2">
        {stack.length === 0 && (
          <div className="text-gray-600 font-mono text-center mt-20 text-xs italic opacity-50">
            Stack is currently empty. Execute PUSH operations to allocate.
          </div>
        )}
        {stack.map((val, idx) => (
          <div 
            key={idx}
            className="group w-full py-2 px-3 bg-gray-900 border-l-2 border-green-500/50 hover:border-green-400 text-green-400 font-mono text-sm break-all animate-fade-in transition-colors duration-200"
          >
            <div className="flex items-start">
              <span className="text-gray-600 w-8 shrink-0 select-none text-xs mt-[2px]">{idx}:</span>
              <span className="font-semibold tracking-wider group-hover:text-green-300">{val}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
