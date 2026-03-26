import React, { useState, useEffect, useRef, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import axios from 'axios';
import { Send, Hexagon, Loader2, Network, Sparkles, Bot, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [messages, setMessages] = useState([
    { 
      role: 'assistant', 
      text: 'Greetings! I am your advanced AI Data Analyst for SAP Order-to-Cash. How can I assist you with your business flows today?' 
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const graphRef = useRef();

  useEffect(() => {
    console.log("Fetching graph data...");
    axios.get('http://127.0.0.1:8000/api/graph')
      .then(res => {
        const gData = res.data;
        console.log(`Received graph data: ${gData.nodes?.length} nodes, ${gData.edges?.length} edges`);
        setGraphData({
            nodes: gData.nodes || [],
            links: gData.edges || []
        });
      })
      .catch(err => console.error("Could not fetch graph data", err));
  }, []);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMessage = { role: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      const resp = await axios.post('http://127.0.0.1:8000/api/chat', { query: input });
      const { sql, results, answer } = resp.data;
      
      const assistantMsg = { 
        role: 'assistant', 
        text: answer, 
        sql, 
        results 
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', text: "Sorry, I encountered an error connecting to the backend!" }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleNodeClick = useCallback((node) => {
    if (graphRef.current) {
      graphRef.current.centerAt(node.x, node.y, 1000);
      graphRef.current.zoom(6, 2000);
    }
    
    let dynamicQuery = "";
    if (node.group === "SalesOrder") {
      dynamicQuery = `Provide a detailed summary of sales order ${node.id.replace("SO_","")}`;
    } else if (node.group === "Billing") {
      dynamicQuery = `Trace the complete flow for billing document ${node.id.replace("BILL_","")}`;
    } else if (node.group === "Customer") {
      dynamicQuery = `Show me all orders and invoices for customer ${node.id.replace("BP_","")}`;
    } else if (node.group === "Delivery") {
      dynamicQuery = `What are the details of delivery ${node.id.replace("DEL_","")}?`;
    }
    
    if (dynamicQuery) {
        setInput(dynamicQuery);
    }
  }, [graphRef]);

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-[#090b10] via-[#0f141e] to-[#07090e] text-white font-sans overflow-hidden">
      
      {/* LEFT: INTERACTIVE 2D GRAPH */}
      <div className="w-[60%] h-full relative border-r border-white/10 shadow-[5px_0_30px_rgba(0,0,0,0.5)] z-10 hidden lg:block">
        
        <div className="absolute top-6 left-6 z-20 p-5 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10 shadow-2xl">
          <h1 className="text-2xl font-black flex items-center gap-3 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
            <Network className="text-blue-400" size={28} />
            Entity Graph View
          </h1>
          <p className="text-xs text-white/50 mt-1 uppercase tracking-widest font-semibold">Semantic Business Relationships</p>
          
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 mt-6 text-sm font-medium text-white/80">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-md bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)]"></div> Orders</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-md bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.8)]"></div> Deliveries</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-md bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]"></div> Invoices</div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-md bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.8)]"></div> Customers</div>
          </div>
        </div>
        
        <ForceGraph2D
          ref={graphRef}
          graphData={graphData}
          nodeLabel="name"
          nodeColor={node => {
            switch(node.group) {
              case 'SalesOrder': return '#3b82f6';
              case 'Delivery': return '#f97316';
              case 'Billing': return '#10b981';
              case 'Customer': return '#a855f7';
              default: return '#94a3b8';
            }
          }}
          nodeRelSize={7}
          linkColor={() => 'rgba(255,255,255,0.15)'}
          linkWidth={2}
          linkDirectionalParticles={3}
          linkDirectionalParticleSpeed={d => 0.004}
          linkDirectionalParticleColor={() => 'rgba(255,255,255,0.8)'}
          onNodeClick={handleNodeClick}
          backgroundColor="rgba(0,0,0,0)"
        />
      </div>

      {/* RIGHT: AI INTELLIGENCE CHAT */}
      <div className="w-full lg:w-[40%] h-full flex flex-col bg-[#11151f]/80 backdrop-blur-3xl relative z-20 overflow-hidden">
        
        {/* Chat Header */}
        <div className="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-black/20 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/20 border border-blue-500/30">
              <Sparkles className="text-blue-400" size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">Data Intelligence</h2>
              <p className="text-[0.65rem] text-blue-400 uppercase tracking-widest font-semibold mt-0.5">Powered by Gemini 2.5 Flash</p>
            </div>
          </div>
        </div>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
          <AnimatePresence>
            {messages.map((msg, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className={cn(
                  "flex gap-4 w-full",
                  msg.role === 'user' ? "justify-end" : "justify-start"
                )}
              >
                {/* Assistant Avatar */}
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 shrink-0 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mt-1">
                    <Bot size={16} className="text-emerald-400" />
                  </div>
                )}

                <div className={cn(
                  "relative max-w-[85%] rounded-2xl p-5 shadow-lg",
                  msg.role === 'user' 
                    ? "bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-tr-sm" 
                    : "bg-[#1e2430] border border-white/10 rounded-tl-sm text-gray-200"
                )}>
                  {/* Markdown Representation */}
                  <div className="leading-relaxed whitespace-pre-wrap text-[0.9rem] prose prose-invert max-w-none">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                  
                  {/* Generated SQL snippet */}
                  {msg.sql && (
                    <div className="mt-4 bg-black/60 rounded-xl overflow-hidden border border-white/5">
                      <div className="bg-[#11151f] px-3 py-1.5 text-[0.65rem] text-white/40 font-mono uppercase tracking-widest flex justify-between items-center border-b border-white/5">
                        <span>Generated Query</span>
                      </div>
                      <div className="p-3 text-[0.75rem] font-mono text-blue-300 overflow-x-auto whitespace-pre">
                        {msg.sql}
                      </div>
                    </div>
                  )}
                  
                  {/* Dynamic Results Table */}
                  {msg.results && msg.results.length > 0 && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/30 shadow-inner">
                      <div className="overflow-x-auto max-h-[300px] custom-scrollbar">
                        <table className="w-full text-left text-[0.75rem]">
                          <thead className="bg-[#1a1f2b] sticky top-0 z-10 shadow-sm">
                            <tr>
                              {Object.keys(msg.results[0]).map(key => (
                                <th key={key} className="px-4 py-3 text-white/70 font-semibold whitespace-nowrap border-b border-white/10">{key}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {msg.results.map((row, i) => (
                              <tr key={i} className="hover:bg-white/5 transition-colors">
                                {Object.values(row).map((val, vi) => (
                                  <td key={vi} className="px-4 py-2.5 text-gray-300 max-w-[200px] truncate" title={String(val)}>
                                    {val !== null && typeof val === 'object' ? JSON.stringify(val) : String(val)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* User Avatar */}
                {msg.role === 'user' && (
                  <div className="w-8 h-8 shrink-0 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center mt-1">
                    <User size={16} className="text-blue-400" />
                  </div>
                )}
              </motion.div>
            ))}
            
            {isTyping && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="flex gap-4 w-full"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                  <Loader2 className="animate-spin text-emerald-400" size={16} /> 
                </div>
                <div className="bg-[#1e2430] border border-white/10 rounded-2xl rounded-tl-sm p-4 flex items-center gap-3">
                  <div className="flex gap-1">
                    <motion.div className="w-1.5 h-1.5 rounded-full bg-blue-400" animate={{ y: [0,-5,0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0 }} />
                    <motion.div className="w-1.5 h-1.5 rounded-full bg-blue-400" animate={{ y: [0,-5,0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }} />
                    <motion.div className="w-1.5 h-1.5 rounded-full bg-blue-400" animate={{ y: [0,-5,0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }} />
                  </div>
                  <span className="text-xs text-blue-300/80 font-medium tracking-wide">Synthesizing network data...</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Floating Input Area */}
        <div className="p-6 bg-gradient-to-t from-[#090b10] to-transparent">
          <div className="relative flex items-end bg-[#1a1f2b]/80 backdrop-blur-xl rounded-2xl border border-white/10 shadow-[0_0_30px_rgba(0,0,0,0.5)] focus-within:border-blue-500/50 focus-within:shadow-[0_0_20px_rgba(59,130,246,0.2)] transition-all duration-300 group">
            <textarea
              className="flex-1 bg-transparent border-none outline-none py-4 pl-5 pr-14 text-sm text-white placeholder:text-gray-500 resize-none max-h-32 min-h-[56px] custom-scrollbar"
              placeholder="Ask me anything about your orders, invoices, or customers..."
              value={input}
              onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 128) + 'px';
              }}
              onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                  }
              }}
              rows={1}
            />
            <button 
              onClick={handleSend}
              disabled={isTyping || !input.trim()}
              className="absolute right-2 bottom-2 p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-white/5 disabled:text-white/20 transition-all shadow-lg active:scale-95 group-focus-within:bg-blue-500 text-white"
            >
              <Send size={18} className={cn("transition-transform", input.trim() ? "translate-x-0.5 -translate-y-0.5" : "")} />
            </button>
          </div>
          <p className="text-[0.65rem] text-center text-white/30 mt-3">
            Press <kbd className="px-1 py-0.5 bg-white/5 rounded border border-white/10 font-mono">Enter</kbd> to send, <kbd className="px-1 py-0.5 bg-white/5 rounded border border-white/10 font-mono">Shift + Enter</kbd> for new line.
          </p>
        </div>
      </div>
    </div>
  );
}
