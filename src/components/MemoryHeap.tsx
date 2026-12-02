import React from 'react';

export default function MemoryHeap({ memory }: { memory: Uint8Array }) {
  // Convert byte array to hex grid in chunks of 32 bytes
  const rows = [];
  for (let i = 0; i < memory.length; i += 32) {
    const chunk = memory.slice(i, i + 32);
    const hexArray = Array.from(chunk).map(b => b.toString(16).padStart(2, '0'));
    rows.push({ offset: i, bytes: hexArray });
  }

  return (
    <div className="flex flex-col bg-black border border-gray-800 rounded-xl p-5 h-full shadow-[0_0_30px_rgba(59,130,246,0.05)]">
      <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-800">
        <h2 className="text-sm font-bold text-blue-500 font-mono tracking-[0.2em] flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
          MEMORY_ARENA
        </h2>
        <div className="text-xs font-mono text-gray-500">ALLOCATED: {memory.length} BYTES</div>
      </div>

      <div className="flex-1 overflow-y-auto font-mono text-[13px] custom-scrollbar pr-2">
        {rows.length === 0 && (
          <div className="text-gray-600 text-center mt-20 text-xs italic opacity-50">
            Memory uninitialized. Awaiting MSTORE operations.
          </div>
        )}
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="flex mb-1 hover:bg-gray-900/50 py-1 rounded transition-colors group">
            <div className="text-gray-600 w-16 shrink-0 select-none border-r border-gray-800 mr-3 pr-2 text-right group-hover:text-gray-400 transition-colors">
              0x{row.offset.toString(16).padStart(4, '0')}
            </div>
            <div className="flex gap-x-[6px] gap-y-1 flex-wrap">
              {row.bytes.map((b, bIdx) => {
                const isZero = b === '00';
                return (
                  <span 
                    key={bIdx} 
                    className={`
                      ${isZero ? 'text-gray-700 font-light' : 'text-blue-400 font-bold bg-blue-900/20 px-[2px] rounded'}
                      hover:ring-1 ring-blue-500 transition-all cursor-crosshair
                    `}
                    title={`Offset: ${row.offset + bIdx}`}
                  >
                    {b}
                  </span>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
