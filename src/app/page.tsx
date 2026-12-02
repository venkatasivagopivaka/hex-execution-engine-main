'use client';

import React, { useState } from 'react';
import StackVisualizer from '../components/StackVisualizer';
import MemoryHeap from '../components/MemoryHeap';
import { useWasmEVM } from '../hooks/useWasmEVM';

type Tab = 'engine' | 'overview' | 'audience' | 'guide' | 'opcodes' | 'threats';

const SCENARIOS: Record<string, { name: string, hex: string, desc: string }> = {
  basic: {
    name: 'Basic Math',
    hex: '6005600A01',
    desc: 'Pushes 5 and 10 to the stack, then adds them.'
  },
  mstore: {
    name: 'Memory Store Simulation',
    hex: '60FF600052',
    desc: 'Stores the value FF into memory at position 0.'
  },
  parityKill: {
    name: 'The Parity Kill (Self-Destruct)',
    hex: '6000FF',
    desc: 'Simulates a contract termination.'
  },
  infiniteLoop: {
    name: 'Infinite Loop (Gas Drain)',
    hex: '5B600056',
    desc: 'JUMPDEST (5B) followed by a jump back to 00, causing a gas drain.'
  },
  stackUnderflow: {
    name: 'Stack Underflow',
    hex: '50',
    desc: 'Attempts to pop a value from an empty stack (POP).'
  },
  custom: {
    name: 'Custom Hex Injection',
    hex: '',
    desc: 'Manually injected hexadecimal bytecode.'
  }
};

export default function Dashboard() {
  const { isReady, loadBytecode, step, pc, stack, memory, halted, error } = useWasmEVM();
  const [selectedScenario, setSelectedScenario] = useState<string>('basic');
  const [inputHex, setInputHex] = useState(SCENARIOS.basic.hex);
  const [activeBytecode, setActiveBytecode] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('engine');

  const handleScenarioChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const key = e.target.value;
    setSelectedScenario(key);
    if (key !== 'custom') {
      setInputHex(SCENARIOS[key].hex);
    }
  };

  const handleLoad = () => {
    const cleanHex = inputHex.replace(/0x|\s/g, '');
    setActiveBytecode(cleanHex);
    loadBytecode(cleanHex);
  };

  // Gas Calculator
  const calculateGasUsed = () => {
    let gas = 0;
    let i = 0;
    while (i < pc && i * 2 < activeBytecode.length) {
      const op = activeBytecode.slice(i * 2, i * 2 + 2).toUpperCase();
      switch (op) {
        case '00': gas += 0; i += 1; break; // STOP
        case '01': gas += 3; i += 1; break; // ADD
        case '02': gas += 5; i += 1; break; // MUL
        case '03': gas += 3; i += 1; break; // SUB
        case '50': gas += 2; i += 1; break; // POP
        case '51': gas += 3; i += 1; break; // MLOAD
        case '52': gas += 12; i += 1; break; // MSTORE
        case '56': gas += 8; i += 1; break; // JUMP
        case '5B': gas += 1; i += 1; break; // JUMPDEST
        case '60': gas += 3; i += 2; break; // PUSH1
        case '61': gas += 3; i += 3; break; // PUSH2
        case 'FF': gas += 5000; i += 1; break; // SELFDESTRUCT (Dummy Metric)
        default: gas += 1; i += 1; break; // Unknown
      }
    }
    return gas;
  };

  const totalGas = calculateGasUsed();

  // The Live Decoder Logic
  const getCurrentOpcodeInfo = () => {
    if (halted) return { cmd: 'Halted', desc: 'Execution terminated safely.' };
    if (!activeBytecode || pc * 2 >= activeBytecode.length) return { cmd: 'Awaiting Input', desc: 'System standing by for bytecode injection.' };

    const op = activeBytecode.slice(pc * 2, pc * 2 + 2).toUpperCase();
    
    switch (op) {
      case '00': return { cmd: 'STOP (0x00)', desc: 'Halts execution completely and frees up the machine state.' };
      case '01': return { cmd: 'ADD (0x01)', desc: 'Pops two 256-bit values from the stack, adds them together, and pushes the result back onto the stack.' };
      case '02': return { cmd: 'MUL (0x02)', desc: 'Pops two 256-bit values, multiplies them, and pushes the result.' };
      case '03': return { cmd: 'SUB (0x03)', desc: 'Pops two values, subtracts the second from the first, and pushes the result.' };
      case '50': return { cmd: 'POP (0x50)', desc: 'Removes the top item from the stack.' };
      case '51': return { cmd: 'MLOAD (0x51)', desc: 'Pops a memory offset from the stack, reads 32 bytes from memory at that offset, and pushes it to the stack.' };
      case '52': return { cmd: 'MSTORE (0x52)', desc: 'Pops an offset and a value from the stack, then saves that 32-byte value into memory at the offset.' };
      case '56': return { cmd: 'JUMP (0x56)', desc: 'Alters the Program Counter to a specified location in the bytecode.' };
      case '5B': return { cmd: 'JUMPDEST (0x5B)', desc: 'Marks a valid destination for jumps.' };
      case '60': 
        const nextByte = activeBytecode.slice(pc * 2 + 2, pc * 2 + 4).toUpperCase();
        return { cmd: `PUSH1 (0x60)`, desc: `Pushing the next 1-byte value (0x${nextByte || '??'}) directly to the top of the stack.` };
      case '61': 
        const nextTwo = activeBytecode.slice(pc * 2 + 2, pc * 2 + 6).toUpperCase();
        return { cmd: `PUSH2 (0x61)`, desc: `Pushing the next 2-byte value (0x${nextTwo || '????'}) directly to the stack.` };
      case 'FF': return { cmd: 'SELFDESTRUCT (0xFF)', desc: 'Simulating termination and deletion of the contract context.' };
      default: return { cmd: `UNKNOWN (0x${op})`, desc: 'Opcode not recognized by the execution engine.' };
    }
  };

  const opcodeInfo = getCurrentOpcodeInfo();

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-4xl animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Project Overview</h2>
            <div className="space-y-4 text-gray-700 leading-relaxed text-lg">
              <p>The Real-Time Hex Code Execution Environment is a tool that helps you see exactly how Ethereum smart contracts work. Usually, when a smart contract runs, it happens invisibly in the background. This tool changes that by letting you type in the raw code (hex codes) and watch what happens step-by-step.</p>
              <p>We built this using a fast C++ engine that runs right in your web browser. This makes the tool run incredibly fast without any lag.</p>
              <p>The main goal of this project is to make learning and testing Ethereum code easy. Instead of guessing what the computer is doing, you can click 'Step' and physically watch how the memory and the numbers change in real-time.</p>
            </div>
          </div>
        );
      case 'audience':
        return (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-4xl animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Target Audience</h2>
            <ul className="space-y-6 text-gray-700 list-none pl-0">
              <li className="flex gap-4">
                <span className="text-blue-500 font-bold text-xl">•</span>
                <div>
                  <strong className="text-gray-900 block mb-1">Blockchain Security Engineers:</strong>
                  For professionals conducting deep-dive audits, this tool provides a sandbox to test malicious bytecode sequences (such as forced self-destructs or reentrancy loops) in a contained, simulated environment before network deployment.
                </div>
              </li>
              <li className="flex gap-4">
                <span className="text-blue-500 font-bold text-xl">•</span>
                <div>
                  <strong className="text-gray-900 block mb-1">Smart Contract Developers:</strong>
                  Writing efficient code requires understanding gas costs at the micro-instruction level. Developers can use this visualizer to step through their compiled operations, identifying redundant PUSH or DUP commands to optimize their gas expenditures.
                </div>
              </li>
              <li className="flex gap-4">
                <span className="text-blue-500 font-bold text-xl">•</span>
                <div>
                  <strong className="text-gray-900 block mb-1">Web3 Protocol Researchers & Students:</strong>
                  The learning curve for EVM architecture is notoriously steep. This dashboard serves as an interactive educational mechanism, translating abstract hexadecimal concepts into visible, step-by-step memory manipulation.
                </div>
              </li>
            </ul>
          </div>
        );
      case 'guide':
        return (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-4xl animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-8">Operation Guide</h2>
            <div className="space-y-8 text-gray-700 text-lg">
              <div className="flex gap-5">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg border border-blue-100">1</div>
                <div>
                  <strong className="text-gray-900 block mb-2">Step 1: Input Bytecode</strong>
                  Obtain raw Ethereum bytecode (hexadecimal string) from a compiler or block explorer and paste it into the main input field. Do not include the '0x' prefix.
                </div>
              </div>
              <div className="flex gap-5">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg border border-blue-100">2</div>
                <div>
                  <strong className="text-gray-900 block mb-2">Step 2: Select a Scenario (Optional)</strong>
                  Alternatively, use the Scenario Dropdown to load pre-configured test cases, including basic arithmetic, memory storage, or known malicious operations like the Parity Kill.
                </div>
              </div>
              <div className="flex gap-5">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg border border-blue-100">3</div>
                <div>
                  <strong className="text-gray-900 block mb-2">Step 3: Step Execution</strong>
                  Click the 'Step' button to advance the Program Counter (PC) by a single instruction. The Live Decoder will automatically translate the current hex opcode into plain English.
                </div>
              </div>
              <div className="flex gap-5">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg border border-blue-100">4</div>
                <div>
                  <strong className="text-gray-900 block mb-2">Step 4: Monitor the Stack</strong>
                  Watch the Stack Visualizer to see how 256-bit values are pushed onto or popped off the LIFO structure.
                </div>
              </div>
              <div className="flex gap-5">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg border border-blue-100">5</div>
                <div>
                  <strong className="text-gray-900 block mb-2">Step 5: Audit Security & Gas</strong>
                  Track the simulated Gas Analyzer to view the computational cost of your execution, and monitor the Threat Intelligence panel for real-time warnings on dangerous opcodes like 0xFF.
                </div>
              </div>
            </div>
          </div>
        );
      case 'opcodes':
        return (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-5xl animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">EVM Opcode Reference</h2>
            <p className="text-gray-500 mb-8">A comprehensive glossary of low-level Ethereum Virtual Machine instruction codes.</p>
            
            <div className="space-y-8">
              {/* Arithmetic & Logic Operations */}
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span> Arithmetic & Logic Operations
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">00</code><span className="font-semibold text-gray-900 w-16">STOP</span> <span className="text-gray-600 text-sm">Halts execution completely.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">01</code><span className="font-semibold text-gray-900 w-16">ADD</span> <span className="text-gray-600 text-sm">Addition operation.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">02</code><span className="font-semibold text-gray-900 w-16">MUL</span> <span className="text-gray-600 text-sm">Multiplication operation.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">03</code><span className="font-semibold text-gray-900 w-16">SUB</span> <span className="text-gray-600 text-sm">Subtraction operation.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">04</code><span className="font-semibold text-gray-900 w-16">DIV</span> <span className="text-gray-600 text-sm">Integer division operation.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">10</code><span className="font-semibold text-gray-900 w-16">LT</span> <span className="text-gray-600 text-sm">Less-than comparison.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">11</code><span className="font-semibold text-gray-900 w-16">GT</span> <span className="text-gray-600 text-sm">Greater-than comparison.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">14</code><span className="font-semibold text-gray-900 w-16">EQ</span> <span className="text-gray-600 text-sm">Equality comparison.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">15</code><span className="font-semibold text-gray-900 w-16">ISZERO</span> <span className="text-gray-600 text-sm">Simple not operator.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">16</code><span className="font-semibold text-gray-900 w-16">AND</span> <span className="text-gray-600 text-sm">Bitwise AND operation.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">17</code><span className="font-semibold text-gray-900 w-16">OR</span> <span className="text-gray-600 text-sm">Bitwise OR operation.</span></div>
                </div>
              </div>

              {/* Environment & Context */}
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Environment & Context
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">30</code><span className="font-semibold text-gray-900 w-32">ADDRESS</span> <span className="text-gray-600 text-sm">Get executing account address.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">31</code><span className="font-semibold text-gray-900 w-32">BALANCE</span> <span className="text-gray-600 text-sm">Get balance of given account.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">32</code><span className="font-semibold text-gray-900 w-32">ORIGIN</span> <span className="text-gray-600 text-sm">Get execution origination address.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">33</code><span className="font-semibold text-gray-900 w-32">CALLER</span> <span className="text-gray-600 text-sm">Get caller address.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">34</code><span className="font-semibold text-gray-900 w-32">CALLVALUE</span> <span className="text-gray-600 text-sm">Get deposited value by the execution.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">35</code><span className="font-semibold text-gray-900 w-32">CALLDATALOAD</span> <span className="text-gray-600 text-sm">Get input data of current environment.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">36</code><span className="font-semibold text-gray-900 w-32">CALLDATASIZE</span> <span className="text-gray-600 text-sm">Get size of input data in environment.</span></div>
                </div>
              </div>

              {/* Memory & Storage */}
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span> Memory & Storage
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">50</code><span className="font-semibold text-gray-900 w-24">POP</span> <span className="text-gray-600 text-sm">Remove item from stack.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">51</code><span className="font-semibold text-gray-900 w-24">MLOAD</span> <span className="text-gray-600 text-sm">Load 32 bytes from memory.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">52</code><span className="font-semibold text-gray-900 w-24">MSTORE</span> <span className="text-gray-600 text-sm">Save 32 bytes to memory.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">53</code><span className="font-semibold text-gray-900 w-24">MSTORE8</span> <span className="text-gray-600 text-sm">Save 1 byte to memory.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">54</code><span className="font-semibold text-gray-900 w-24">SLOAD</span> <span className="text-gray-600 text-sm">Load word from storage.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">55</code><span className="font-semibold text-gray-900 w-24">SSTORE</span> <span className="text-gray-600 text-sm">Save word to storage.</span></div>
                </div>
              </div>

              {/* Stack Operations */}
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-500"></span> Stack Operations (Push/Dup/Swap)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-100 flex flex-col gap-2">
                    <div className="flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">60 - 7F</code><span className="font-bold text-gray-900">PUSH1 to PUSH32</span></div>
                    <span className="text-gray-600 text-sm pl-1">Place 1 to 32 bytes of data directly onto the top of the stack.</span>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-100 flex flex-col gap-2">
                    <div className="flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">80 - 8F</code><span className="font-bold text-gray-900">DUP1 to DUP16</span></div>
                    <span className="text-gray-600 text-sm pl-1">Duplicate the Nth stack item and push it to the top.</span>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-100 flex flex-col gap-2">
                    <div className="flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">90 - 9F</code><span className="font-bold text-gray-900">SWAP1 to SWAP16</span></div>
                    <span className="text-gray-600 text-sm pl-1">Exchange the 1st stack item with the Nth stack item.</span>
                  </div>
                </div>
              </div>

              {/* System & Control Flow */}
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500"></span> System & Control Flow
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">F0</code><span className="font-semibold text-gray-900 w-32">CREATE</span> <span className="text-gray-600 text-sm">Create a new account with code.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">F1</code><span className="font-semibold text-gray-900 w-32">CALL</span> <span className="text-gray-600 text-sm">Message-call into an account.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">F3</code><span className="font-semibold text-gray-900 w-32">RETURN</span> <span className="text-gray-600 text-sm">Halt execution returning output data.</span></div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex items-center"><code className="bg-white border border-gray-200 text-gray-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">FD</code><span className="font-semibold text-gray-900 w-32">REVERT</span> <span className="text-gray-600 text-sm">Halt execution reverting state changes.</span></div>
                  <div className="p-3 bg-red-50 rounded-lg border border-red-100 flex items-center"><code className="bg-white border border-red-200 text-red-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">FE</code><span className="font-semibold text-red-900 w-32">INVALID</span> <span className="text-red-600 text-sm font-medium">Designated invalid instruction.</span></div>
                  <div className="p-3 bg-red-50 rounded-lg border border-red-100 flex items-center"><code className="bg-white border border-red-200 text-red-800 px-2 py-1 rounded shadow-sm mr-3 font-mono font-bold text-xs">FF</code><span className="font-semibold text-red-900 w-32">SELFDESTRUCT</span> <span className="text-red-600 text-sm font-medium">Halt execution & delete account.</span></div>
                </div>
              </div>
            </div>
          </div>
        );
      case 'threats':
        return (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-4xl animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 border border-red-200 flex items-center justify-center text-red-600 text-xl shadow-inner">🛡️</div>
              Threat Intelligence
            </h2>
            <p className="text-gray-600 leading-relaxed text-lg mb-8">
              A comprehensive encyclopedia of real-world smart contract vulnerabilities, their low-level execution mechanics, and historical impact.
            </p>
            
            <div className="space-y-6">
              <div className="p-6 border border-gray-200 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
                <h3 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="text-red-500 text-xl">■</span> The SELFDESTRUCT (0xFF) Vulnerability
                </h3>
                <p className="text-gray-700 leading-relaxed mb-4 text-base">
                  The <code className="bg-white px-2 py-1 rounded border border-gray-200 font-mono text-sm text-gray-800 shadow-sm mx-1">SELFDESTRUCT</code> opcode (0xFF) permanently deletes a smart contract from the blockchain and forwards its remaining balance to a designated address. If access controls are misconfigured, any external actor can trigger this opcode, obliterating the contract entirely.
                </p>
                <div className="bg-white p-4 rounded-lg border border-gray-200 border-l-4 border-l-red-500 shadow-sm">
                  <span className="font-semibold text-gray-900">Historical Impact:</span> The $280M Parity Wallet freeze. A user named "devops199" accidentally took ownership of the Parity multi-sig library contract and invoked SELFDESTRUCT, permanently freezing over 500,000 ETH.
                </div>
              </div>

              <div className="p-6 border border-gray-200 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
                <h3 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="text-red-500 text-xl">■</span> Reentrancy Attacks
                </h3>
                <p className="text-gray-700 leading-relaxed mb-4 text-base">
                  A reentrancy attack occurs when a contract makes an external call to an untrusted address before updating its internal state. The untrusted contract can recursively call back into the original function, repeatedly draining funds or gas before the initial execution sequence finishes.
                </p>
                <div className="bg-white p-4 rounded-lg border border-gray-200 border-l-4 border-l-red-500 shadow-sm">
                  <span className="font-semibold text-gray-900">Historical Impact:</span> The $60M DAO Hack (2016). Attackers exploited a recursive withdrawal vulnerability, draining millions of dollars in ETH and forcing the controversial Ethereum hard fork (creating Ethereum Classic).
                </div>
              </div>

              <div className="p-6 border border-gray-200 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
                <h3 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="text-red-500 text-xl">■</span> Integer Underflow / Overflow
                </h3>
                <p className="text-gray-700 leading-relaxed mb-4 text-base">
                  Prior to Solidity 0.8.0, arithmetic operations did not revert on overflow by default. An underflow occurs when subtracting from zero rolls the integer backwards to its maximum value (e.g., <code className="bg-white px-2 py-1 rounded border border-gray-200 font-mono text-sm text-gray-800 shadow-sm mx-1">0 - 1 = 2^256 - 1</code>), granting the attacker mathematically impossible token balances.
                </p>
                <div className="bg-white p-4 rounded-lg border border-gray-200 border-l-4 border-l-red-500 shadow-sm">
                  <span className="font-semibold text-gray-900">Historical Impact:</span> The BEC Token Hack. Attackers exploited an unchecked multiplication bug in the batchTransfer function, generating infinitely large token balances out of thin air.
                </div>
              </div>
            </div>
          </div>
        );
      case 'engine':
      default:
        return (
          <div className="flex flex-col gap-6 animate-fade-in max-w-[1600px]">
            {/* Title */}
            <div className="mb-2">
              <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 tracking-tight">
                Real-Time Hex Code Execution Environment
              </h1>
              <p className="text-gray-500 mt-2 text-lg">Visualize and debug smart contract bytecodes natively.</p>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Live Decoder Panel */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-shrink-0 bg-blue-50 text-blue-700 rounded-lg p-5 flex flex-col justify-center items-center min-w-[200px] border border-blue-100">
                   <span className="text-xs font-semibold uppercase tracking-wider mb-2 opacity-80">Live Decoder</span>
                   <span className="font-mono font-bold text-2xl">
                     {opcodeInfo.cmd}
                   </span>
                </div>
                <div className="flex-1 text-gray-700 text-base leading-relaxed">
                   {opcodeInfo.desc}
                </div>
              </div>

              {/* Live Gas Analyzer Panel */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-shrink-0 bg-amber-50 text-amber-700 rounded-lg p-5 flex flex-col justify-center items-center min-w-[200px] border border-amber-100">
                   <span className="text-xs font-semibold uppercase tracking-wider mb-2 opacity-80">Total Gas Used</span>
                   <span className="font-mono font-bold text-3xl">
                     {totalGas}
                   </span>
                </div>
                <div className="flex-1 text-gray-700 text-base leading-relaxed">
                   Gas represents computational cost. It is consumed sequentially as the Wasm engine executes logic.
                </div>
              </div>
            </div>

            {/* Control Panel with Scenario Templates */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Select Scenario Template</label>
                <div className="flex flex-col md:flex-row gap-4 items-center">
                  <select 
                    value={selectedScenario} 
                    onChange={handleScenarioChange}
                    className="w-full md:w-1/3 p-3 font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {Object.entries(SCENARIOS).map(([key, scn]) => (
                      <option key={key} value={key}>{scn.name}</option>
                    ))}
                  </select>
                  <p className="text-sm text-gray-500 flex-1">{SCENARIOS[selectedScenario].desc}</p>
                </div>
              </div>
              
              <div className="flex flex-col lg:flex-row gap-4 items-center pt-2 border-t border-gray-100">
                <input 
                  type="text" 
                  value={inputHex}
                  onChange={(e) => {
                    setInputHex(e.target.value);
                    setSelectedScenario('custom');
                  }}
                  className="flex-1 p-4 w-full font-mono text-xl text-gray-700 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all uppercase placeholder-gray-400"
                  placeholder="Enter Hexadecimal..."
                />
                <div className="flex gap-4 w-full lg:w-auto">
                  <button 
                    onClick={handleLoad}
                    disabled={!isReady}
                    className="flex-1 lg:flex-none px-8 py-4 font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 text-lg"
                  >
                    Load Core
                  </button>
                  <button 
                    onClick={step}
                    disabled={!isReady || halted}
                    className="flex-1 lg:flex-none px-10 py-4 font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 flex items-center justify-center gap-3 shadow-sm text-lg active:scale-95"
                  >
                    Step Fwd
                    <span className="font-mono text-sm bg-white/20 text-white px-2 py-1 rounded">PC: {pc.toString().padStart(3, '0')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-5 rounded-xl text-base font-medium flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-red-500"></div>
                Runtime Error: {error}
              </div>
            )}
            {halted && !error && pc > 0 && (
              <div className="bg-green-50 border border-green-200 text-green-700 p-5 rounded-xl text-base font-medium flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                Execution Terminated Safely at PC: {pc}
              </div>
            )}

            {/* Execution Architecture Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-[500px] flex-1">
              
              {/* Stack Visualizer */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col overflow-hidden">
                <div className="flex justify-between items-center mb-5">
                  <h2 className="text-xl font-semibold text-gray-900">Stack Frames</h2>
                  <span className="text-sm font-mono text-gray-500 bg-gray-100 px-3 py-1 rounded-md font-medium border border-gray-200">Depth: {stack.length}</span>
                </div>
                {/* Embed the dark component inside a dark wrapper for premium contrast */}
                <div className="flex-1 overflow-hidden rounded-xl bg-black border border-gray-800 p-1">
                  <StackVisualizer stack={stack} />
                </div>
              </div>

              {/* Memory Visualizer */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col overflow-hidden">
                <div className="flex justify-between items-center mb-5">
                  <h2 className="text-xl font-semibold text-gray-900">Memory Arena</h2>
                  <span className="text-sm font-mono text-gray-500 bg-gray-100 px-3 py-1 rounded-md font-medium border border-gray-200">Size: {memory.length}B</span>
                </div>
                <div className="flex-1 overflow-hidden rounded-xl bg-black border border-gray-800 p-1">
                   <MemoryHeap memory={memory} />
                </div>
              </div>

            </div>

            {/* Security Audit Panel */}
            <div className="mt-2">
              {activeBytecode && (activeBytecode.toUpperCase().includes('FF')) ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 flex items-center gap-5 shadow-sm">
                  <div className="w-12 h-12 rounded-full bg-red-100 border border-red-200 flex items-center justify-center text-red-600 text-2xl shadow-inner">🔴</div>
                  <div>
                    <h3 className="text-red-800 font-bold text-lg tracking-wide">HIGH RISK: Self-Destruct operation (0xFF) detected! This can delete the contract.</h3>
                  </div>
                </div>
              ) : activeBytecode && (activeBytecode.toUpperCase().includes('5B600056')) ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 flex items-center gap-5 shadow-sm">
                  <div className="w-12 h-12 rounded-full bg-red-100 border border-red-200 flex items-center justify-center text-red-600 text-2xl shadow-inner">🔴</div>
                  <div>
                    <h3 className="text-red-800 font-bold text-lg tracking-wide">HIGH RISK: Infinite loop detected! This will drain all Gas.</h3>
                  </div>
                </div>
              ) : activeBytecode && (activeBytecode === '50' || activeBytecode.toUpperCase().includes('50')) ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 flex items-center gap-5 shadow-sm">
                  <div className="w-12 h-12 rounded-full bg-yellow-100 border border-yellow-200 flex items-center justify-center text-yellow-600 text-2xl shadow-inner">🟡</div>
                  <div>
                    <h3 className="text-yellow-800 font-bold text-lg tracking-wide">WARNING: Potential Stack Underflow! Trying to POP from an empty stack.</h3>
                  </div>
                </div>
              ) : activeBytecode ? (
                <div className="bg-green-50 border border-green-200 rounded-xl p-6 flex items-center gap-5 shadow-sm">
                  <div className="w-12 h-12 rounded-full bg-green-100 border border-green-200 flex items-center justify-center text-green-600 text-2xl shadow-inner">🟢</div>
                  <div>
                    <h3 className="text-green-800 font-bold text-lg tracking-wide">Code looks secure.</h3>
                  </div>
                </div>
              ) : null}
            </div>

          </div>
        );
    }
  };

  const NavButton = ({ id, label }: { id: Tab, label: string }) => (
    <button 
      onClick={() => setActiveTab(id)}
      className={`w-full text-left px-5 py-3 rounded-lg font-medium text-sm transition-all flex items-center gap-3 ${
        activeTab === id 
        ? 'bg-blue-50 text-blue-700 shadow-sm border border-blue-100' 
        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 border border-transparent'
      }`}
    >
      <div className={`w-1.5 h-1.5 rounded-full ${activeTab === id ? 'bg-blue-500' : 'bg-transparent'}`}></div>
      {label}
    </button>
  );

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans selection:bg-blue-100 selection:text-blue-900 overflow-hidden">
      
      {/* LEFT SIDEBAR: NAVIGATION MENU */}
      <aside className="w-72 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col h-full shadow-sm z-10">
        
        {/* Sidebar Header */}
        <div className="p-8 border-b border-gray-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md bg-gradient-to-br from-blue-500 to-blue-700">
              <div className="w-3 h-3 rounded-full bg-white shadow-sm"></div>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">X-Ray EVM</h1>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-gray-500 mt-4 bg-gray-50 w-fit px-3 py-1.5 rounded-full border border-gray-100">
             <span className={`w-2 h-2 rounded-full ${isReady ? 'bg-green-500' : 'bg-yellow-500 animate-pulse'}`}></span>
             {isReady ? 'Wasm Engine Online' : 'Booting Core...'}
          </div>
        </div>

        {/* Navigation Links */}
        <div className="p-5 flex flex-col gap-1 flex-1 overflow-y-auto custom-scrollbar">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 mt-2 px-3">Dashboard</div>
          <NavButton id="engine" label="Execution Engine" />
          
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 mt-8 px-3">Documentation</div>
          <NavButton id="threats" label="Threat Intelligence" />
          <NavButton id="overview" label="Project Overview" />
          <NavButton id="audience" label="Target Audience" />
          <NavButton id="guide" label="How to Use" />
          <NavButton id="opcodes" label="EVM Opcodes" />
        </div>

        {/* Sidebar Footer */}
        <div className="p-6 border-t border-gray-100 bg-gray-50/50">
          <div className="text-xs text-gray-400 font-medium">v0.1.0-alpha • Enterprise Edition</div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 h-full overflow-y-auto bg-gray-50 p-8 lg:p-12">
        <div className="max-w-7xl mx-auto h-full">
          {renderContent()}
        </div>
      </main>

    </div>
  );
}
