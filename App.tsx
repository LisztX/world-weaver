import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, Share2, Calendar, LayoutDashboard, Settings, 
  Plus, Save, Upload, Download, Sparkles, X, Check, Search, Info, Edit, Trash2, Camera, Palette, MoreHorizontal, GripVertical, ChevronDown, ChevronUp
} from 'lucide-react';
import { Character, Relationship, PlotEvent, WorldData, ViewMode, PlotLane } from './types';
import { STORAGE_KEY, FIRST_VISIT_KEY, PRESET_COLORS, RELATIONSHIP_COLORS } from './constants';
import * as gemini from './services/geminiService';
import RelationshipGraph from './components/RelationshipGraph';

// --- Helper Components ---

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto ring-1 ring-slate-900/5">
        <div className="flex justify-between items-center p-5 border-b sticky top-0 bg-white z-10">
          <h3 className="text-xl font-bold text-slate-800">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-5">{children}</div>
      </div>
    </div>
  );
};

const LoadingSpinner = () => (
  <div className="flex items-center justify-center p-3 text-accent">
    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-current"></div>
    <span className="ml-2 text-sm font-medium">AI 正在思考...</span>
  </div>
);

const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className={`w-full p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-shadow ${props.className}`} />
);

const TextArea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...props} className={`w-full p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-shadow ${props.className}`} />
);

const Label = ({ children, icon: Icon }: { children?: React.ReactNode, icon?: any }) => (
  <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center">
    {Icon && <Icon size={14} className="mr-1.5 text-slate-500"/>}
    {children}
  </label>
);

// --- Main App ---

export default function App() {
  // State
  const [data, setData] = useState<WorldData>({
    characters: [],
    relationships: [],
    events: [],
    lanes: [], // Init empty
    lastUpdated: Date.now(),
  });
  const [view, setView] = useState<ViewMode>('dashboard');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);

  // Modals & Editing
  const [isCharModalOpen, setIsCharModalOpen] = useState(false);
  const [isRelModalOpen, setIsRelModalOpen] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  
  // Lane Modal
  const [isLaneModalOpen, setIsLaneModalOpen] = useState(false);
  const [tempLaneName, setTempLaneName] = useState("");
  const [editingLaneId, setEditingLaneId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [aiPrompt, setAiPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [aiPreviewData, setAiPreviewData] = useState<any | null>(null);

  const [tempChar, setTempChar] = useState<Partial<Character>>({ name: '', description: '', tags: [], color: PRESET_COLORS[6], avatarUrl: '' });
  const [tempRel, setTempRel] = useState<Partial<Relationship>>({ sourceId: '', targetId: '', label: '', color: '#94a3b8' });
  const [tempEvent, setTempEvent] = useState<Partial<PlotEvent>>({ title: '', content: '', timestamp: '', color: PRESET_COLORS[6], laneId: '' });

  // Initialize
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Migration: ensure lanes exist
        if (!parsed.lanes || parsed.lanes.length === 0) {
          parsed.lanes = [{ id: 'default-lane', name: '主线剧情' }];
          // Assign events without lane to default
          if (parsed.events) {
            parsed.events = parsed.events.map((e: any) => ({ ...e, laneId: e.laneId || 'default-lane' }));
          }
        }
        setData(parsed);
      } catch (e) {
        console.error("Failed to load data", e);
      }
    } else {
        // New data init
        setData(prev => ({ ...prev, lanes: [{ id: 'default-lane', name: '主线剧情' }] }));
    }

    const visited = localStorage.getItem(FIRST_VISIT_KEY);
    if (!visited) {
      setShowOnboarding(true);
      localStorage.setItem(FIRST_VISIT_KEY, "true");
    }
  }, []);

  // Save on change
  useEffect(() => {
    if (data.lastUpdated > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  }, [data]);

  // Actions
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `world_weaver_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const imported = JSON.parse(ev.target?.result as string);
          if (imported.characters && imported.events) {
            // Migration for imported data
            if (!imported.lanes || imported.lanes.length === 0) {
               imported.lanes = [{ id: 'default-lane', name: '主线剧情' }];
               imported.events = imported.events.map((e: any) => ({ ...e, laneId: e.laneId || 'default-lane' }));
            }
            setData(imported);
            alert("导入成功！");
          }
        } catch (err) {
          alert("文件格式错误");
        }
      };
      reader.readAsText(file);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempChar(prev => ({ ...prev, avatarUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  // AI Logic
  const handleAiCharGen = async () => {
    if (!aiPrompt.trim()) return;
    setIsLoading(true);
    try {
      const res = await gemini.generateCharacterAI(aiPrompt);
      setAiPreviewData({ type: 'character', data: res });
    } catch (e) {
      alert("AI 生成失败，请检查网络或 API Key");
    } finally {
      setIsLoading(false);
    }
  };

  const applyAiChar = () => {
    if (aiPreviewData && aiPreviewData.type === 'character') {
      const res = aiPreviewData.data;
      setTempChar(prev => ({ 
        ...prev, 
        ...res, 
        color: res.color || prev.color 
      }));
      setAiPreviewData(null);
      setAiPrompt("");
    }
  };

  const handleAiRelGen = async () => {
    if (!aiPrompt.trim()) return;
    setIsLoading(true);
    try {
      const existingNames = data.characters.map(c => c.name);
      const resList = await gemini.analyzeRelationshipsAI(aiPrompt, existingNames);
      setAiPreviewData({ type: 'relationship', data: resList }); // This is an array
    } catch (e) {
      alert("AI 分析失败");
    } finally {
      setIsLoading(false);
    }
  };

  const applyAiRel = () => {
    if (aiPreviewData && aiPreviewData.type === 'relationship') {
      const resList = aiPreviewData.data;
      if (Array.isArray(resList)) {
        const newRels: Relationship[] = [];
        resList.forEach((r: any) => {
          const source = data.characters.find(c => c.name.toLowerCase() === r.sourceName?.toLowerCase());
          const target = data.characters.find(c => c.name.toLowerCase() === r.targetName?.toLowerCase());
          if (source && target) {
            newRels.push({
              id: Date.now() + Math.random().toString(),
              sourceId: source.id,
              targetId: target.id,
              label: r.label || 'Unknown',
              description: r.description,
              color: '#94a3b8'
            });
          }
        });
        setData(prev => ({ ...prev, relationships: [...prev.relationships, ...newRels], lastUpdated: Date.now() }));
        setAiPreviewData(null);
        setAiPrompt("");
        setIsRelModalOpen(false);
        alert(`已自动添加 ${newRels.length} 个关系`);
      }
    }
  };

  const handleAiEventGen = async () => {
    if (!aiPrompt.trim()) return;
    setIsLoading(true);
    try {
      const charNames = data.characters.map(c => c.name);
      const res = await gemini.generateEventAI(aiPrompt, charNames);
      
      const involvedIds = (res as any).involvedCharacterNames?.map((name: string) => {
        const c = data.characters.find(char => char.name.toLowerCase().includes(name.toLowerCase()));
        return c ? c.id : null;
      }).filter(Boolean) || [];

      setAiPreviewData({ type: 'event', data: { ...res, characterIds: involvedIds } });
    } catch (e) {
      alert("AI 剧情生成失败");
    } finally {
      setIsLoading(false);
    }
  };

  const applyAiEvent = () => {
    if (aiPreviewData && aiPreviewData.type === 'event') {
      const res = aiPreviewData.data;
      setTempEvent(prev => ({ ...prev, ...res }));
      setAiPreviewData(null);
      setAiPrompt("");
    }
  };

  // CRUD
  const openEditChar = (char: Character) => {
    setTempChar(char);
    setEditingId(char.id);
    setIsCharModalOpen(true);
    setAiPreviewData(null);
  };

  const openEditRel = (rel: Relationship) => {
    setTempRel(rel);
    setEditingId(rel.id);
    setIsRelModalOpen(true);
    setAiPreviewData(null);
  };

  const openEditEvent = (event: PlotEvent) => {
    setTempEvent(event);
    setEditingId(event.id);
    setIsEventModalOpen(true);
    setAiPreviewData(null);
  };

  const resetModals = () => {
    setEditingId(null);
    setAiPreviewData(null);
    setAiPrompt("");
    setTempChar({ name: '', description: '', tags: [], color: PRESET_COLORS[6], avatarUrl: '' });
    setTempRel({ sourceId: '', targetId: '', label: '', color: '#94a3b8' });
    setTempEvent({ title: '', content: '', timestamp: '', color: PRESET_COLORS[6], laneId: data.lanes[0]?.id || '' });
  };

  const saveCharacter = () => {
    if (!tempChar.name) return;
    setData(prev => {
      const newChar = {
        id: editingId || Date.now().toString(),
        name: tempChar.name!,
        description: tempChar.description || '',
        tags: tempChar.tags || [],
        color: tempChar.color || PRESET_COLORS[0],
        avatarUrl: tempChar.avatarUrl
      };
      
      const list = editingId 
        ? prev.characters.map(c => c.id === editingId ? newChar : c) 
        : [...prev.characters, newChar];
      
      return { ...prev, characters: list, lastUpdated: Date.now() };
    });
    setIsCharModalOpen(false);
    resetModals();
  };

  const saveRelation = () => {
    if (!tempRel.sourceId || !tempRel.targetId) return;
    setData(prev => {
      const newRel = {
        id: editingId || Date.now().toString(),
        sourceId: tempRel.sourceId!,
        targetId: tempRel.targetId!,
        label: tempRel.label || 'Relation',
        description: tempRel.description || '',
        color: tempRel.color || '#94a3b8'
      };
      
      const list = editingId 
        ? prev.relationships.map(r => r.id === editingId ? newRel : r)
        : [...prev.relationships, newRel];

      return { ...prev, relationships: list, lastUpdated: Date.now() };
    });
    setIsRelModalOpen(false);
    resetModals();
  };

  const saveEvent = () => {
    if (!tempEvent.title) return;
    setData(prev => {
      // Default to first lane if none specified
      const targetLaneId = tempEvent.laneId || prev.lanes[0]?.id || 'default';
      
      const newEvent = {
        id: editingId || Date.now().toString(),
        title: tempEvent.title!,
        timestamp: tempEvent.timestamp || 'Unknown Time',
        content: tempEvent.content || '',
        characterIds: tempEvent.characterIds || [],
        color: tempEvent.color || PRESET_COLORS[5],
        order: editingId ? (prev.events.find(e => e.id === editingId)?.order || 0) : prev.events.length,
        laneId: targetLaneId
      };

      const list = editingId
        ? prev.events.map(e => e.id === editingId ? newEvent : e)
        : [...prev.events, newEvent];

      return { ...prev, events: list, lastUpdated: Date.now() };
    });
    setIsEventModalOpen(false);
    resetModals();
  };

  const deleteItem = (type: 'char' | 'rel' | 'event', id: string) => {
    if (!confirm("确定删除吗？")) return;
    setData(prev => {
      let update = {};
      if (type === 'char') {
        update = { 
          characters: prev.characters.filter(c => c.id !== id),
          relationships: prev.relationships.filter(r => r.sourceId !== id && r.targetId !== id),
          events: prev.events.map(e => ({...e, characterIds: e.characterIds.filter(cid => cid !== id)}))
        };
        if (selectedCharacterId === id) setSelectedCharacterId(null);
      } else if (type === 'rel') {
        update = { relationships: prev.relationships.filter(r => r.id !== id) };
      } else if (type === 'event') {
        update = { events: prev.events.filter(e => e.id !== id) };
      }
      return { ...prev, ...update, lastUpdated: Date.now() };
    });
  };

  // Lane Management
  const openAddLane = () => {
    setEditingLaneId(null);
    setTempLaneName("");
    setIsLaneModalOpen(true);
  };

  const openEditLane = (id: string, name: string) => {
    setEditingLaneId(id);
    setTempLaneName(name);
    setIsLaneModalOpen(true);
  };

  const saveLane = () => {
    if (!tempLaneName.trim()) return;
    setData(prev => {
      if (editingLaneId) {
        return {
          ...prev,
          lanes: prev.lanes.map(l => l.id === editingLaneId ? { ...l, name: tempLaneName } : l),
          lastUpdated: Date.now()
        };
      } else {
        return {
          ...prev,
          lanes: [...prev.lanes, { id: Date.now().toString(), name: tempLaneName }],
          lastUpdated: Date.now()
        };
      }
    });
    setIsLaneModalOpen(false);
  };
  
  const deleteLane = (id: string) => {
    if (data.lanes.length <= 1) {
      alert("至少保留一条剧情线");
      return;
    }
    if (confirm("删除此剧情线会将其中事件移动到第一条线，确定吗？")) {
      setData(prev => {
        const fallbackId = prev.lanes.find(l => l.id !== id)?.id || 'default';
        return {
          ...prev,
          lanes: prev.lanes.filter(l => l.id !== id),
          events: prev.events.map(e => e.laneId === id ? { ...e, laneId: fallbackId } : e),
          lastUpdated: Date.now()
        };
      });
    }
  };

  // Drag and Drop Logic
  const handleDragStart = (e: React.DragEvent, eventId: string) => {
    e.dataTransfer.setData('eventId', eventId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, laneId: string) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData('eventId');
    if (!eventId) return;

    setData(prev => {
      const draggedEvent = prev.events.find(ev => ev.id === eventId);
      if (!draggedEvent) return prev;

      if (draggedEvent.laneId !== laneId) {
         return {
           ...prev,
           events: prev.events.map(ev => ev.id === eventId ? { ...ev, laneId } : ev),
           lastUpdated: Date.now()
         };
      }
      return prev;
    });
  };

  // View Components

  const SidePanel = () => {
    if (selectedCharacterId) {
      const char = data.characters.find(c => c.id === selectedCharacterId);
      if (!char) return null;

      const relatedRels = data.relationships.filter(r => r.sourceId === char.id || r.targetId === char.id);
      const relatedEvents = data.events.filter(e => e.characterIds.includes(char.id)).sort((a,b) => a.order - b.order);

      return (
        <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex justify-between items-start bg-slate-50">
            <div className="flex items-center">
              <div className="w-12 h-12 rounded-full border-2 border-white shadow-sm overflow-hidden bg-slate-200 mr-3 flex-shrink-0">
                {char.avatarUrl ? (
                  <img src={char.avatarUrl} alt={char.name} className="w-full h-full object-cover"/>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white font-bold text-xl" style={{backgroundColor: char.color}}>
                    {char.name[0]}
                  </div>
                )}
              </div>
              <div>
                <h3 className="font-bold text-lg text-slate-800">{char.name}</h3>
                <div className="flex gap-1 flex-wrap">
                  {char.tags.slice(0, 3).map(t => <span key={t} className="text-[10px] px-1 bg-white border rounded text-slate-500">{t}</span>)}
                </div>
              </div>
            </div>
            <button onClick={() => setSelectedCharacterId(null)} className="text-slate-400 hover:text-slate-600"><X size={18}/></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">简介</h4>
              <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">{char.description || '暂无描述'}</p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">人际关系 ({relatedRels.length})</h4>
              <div className="space-y-2">
                {relatedRels.length === 0 && <span className="text-sm text-slate-400">暂无关系</span>}
                {relatedRels.map(rel => {
                  const isSource = rel.sourceId === char.id;
                  const other = data.characters.find(c => c.id === (isSource ? rel.targetId : rel.sourceId));
                  if (!other) return null;
                  return (
                    <div key={rel.id} className="flex items-center text-sm p-2 rounded hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors cursor-pointer" onClick={() => setSelectedCharacterId(other.id)}>
                      <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: rel.color || '#cbd5e1' }} />
                      <span className="text-slate-500 mr-1">{isSource ? '→' : '←'}</span>
                      <span className="font-medium text-slate-700 mr-2">{rel.label}</span>
                      <span className="text-slate-900">{other.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">参与事件 ({relatedEvents.length})</h4>
              <div className="space-y-3 relative border-l-2 border-slate-100 ml-1.5 pl-4">
                {relatedEvents.length === 0 && <span className="text-sm text-slate-400">暂无记录</span>}
                {relatedEvents.map(ev => (
                  <div key={ev.id} className="relative">
                    <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ backgroundColor: ev.color }}></div>
                    <div className="text-xs text-slate-500 mb-0.5">{ev.timestamp}</div>
                    <div className="text-sm font-medium text-slate-800">{ev.title}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100">
               <button onClick={() => openEditChar(char)} className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium flex items-center justify-center">
                 <Edit size={14} className="mr-2"/> 编辑角色资料
               </button>
            </div>
          </div>
        </div>
      );
    }

    // DASHBOARD: Simplified Timeline List
    return (
      <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-700 flex items-center">
            <Calendar size={18} className="mr-2 text-accent"/> 剧情简表
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
           {data.events.length === 0 ? (
             <div className="text-center py-10 text-slate-400 text-sm">暂无剧情</div>
           ) : (
             <div className="space-y-3">
                {data.events.sort((a,b) => a.order - b.order).slice(0, 20).map(event => (
                  <div key={event.id} className="flex items-start gap-3 p-2 hover:bg-slate-50 rounded border border-transparent hover:border-slate-100 transition-all cursor-pointer" onClick={() => openEditEvent(event)}>
                    <div className="w-1.5 h-full rounded-full bg-slate-200 shrink-0 self-stretch my-1" style={{backgroundColor: event.color}}></div>
                    <div className="flex-1 min-w-0">
                       <div className="flex justify-between items-baseline mb-0.5">
                         <h4 className="font-bold text-slate-800 text-sm truncate">{event.title}</h4>
                         <span className="text-[10px] text-slate-400 font-mono ml-2 shrink-0">{event.timestamp}</span>
                       </div>
                       <div className="flex flex-wrap gap-1">
                          {event.characterIds.slice(0, 4).map(cid => {
                              const c = data.characters.find(char => char.id === cid);
                              return c ? <span key={cid} className="text-[10px] text-slate-500 bg-slate-100 px-1 rounded">{c.name}</span> : null;
                          })}
                          {event.characterIds.length > 4 && <span className="text-[10px] text-slate-400">...</span>}
                       </div>
                    </div>
                  </div>
                ))}
             </div>
           )}
        </div>
        <div className="p-3 border-t border-slate-100 bg-slate-50">
           <button onClick={() => setView('timeline')} className="w-full py-2 bg-white border border-slate-200 hover:border-accent text-accent rounded-lg text-sm font-medium flex items-center justify-center transition-colors">
              查看完整时间轴
           </button>
        </div>
      </div>
    );
  };

  // Improved AI Preview Component
  const AiPreviewBox = ({ onApply, onDiscard }: { onApply: () => void, onDiscard: () => void }) => {
    if (!aiPreviewData) return null;

    let content = null;
    const { type, data: preview } = aiPreviewData;

    if (type === 'character') {
      content = (
        <div className="flex gap-4 bg-white p-4 rounded-lg border border-amber-100 shadow-sm">
           <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center text-white font-bold text-xl shrink-0" style={{backgroundColor: preview.color}}>
              {preview.name?.[0]}
           </div>
           <div>
              <div className="font-bold text-lg text-slate-800">{preview.name}</div>
              <div className="flex gap-1 flex-wrap my-1">
                {preview.tags?.map((t: string) => <span key={t} className="text-xs bg-amber-100 text-amber-800 px-1.5 rounded">{t}</span>)}
              </div>
              <p className="text-xs text-slate-600 line-clamp-3">{preview.description}</p>
           </div>
        </div>
      );
    } else if (type === 'relationship') {
       content = (
         <div className="bg-white rounded-lg border border-amber-100 shadow-sm overflow-hidden">
           <div className="px-3 py-2 bg-amber-50 text-xs font-bold text-amber-800 border-b border-amber-100">识别到 {preview.length} 条关系</div>
           <div className="max-h-40 overflow-y-auto p-2 space-y-2">
             {preview.map((rel: any, i: number) => (
               <div key={i} className="flex items-center text-xs justify-between bg-slate-50 p-2 rounded">
                  <span className="font-bold">{rel.sourceName}</span>
                  <span className="px-2 text-slate-400">-- {rel.label} {'-->'}</span>
                  <span className="font-bold">{rel.targetName}</span>
               </div>
             ))}
           </div>
         </div>
       );
    } else if (type === 'event') {
      content = (
        <div className="bg-white p-4 rounded-lg border border-amber-100 shadow-sm relative overflow-hidden">
           <div className="absolute top-0 left-0 w-1 h-full" style={{backgroundColor: preview.color || '#ccc'}}></div>
           <div className="pl-3">
              <div className="flex justify-between items-baseline mb-1">
                 <h4 className="font-bold text-slate-800">{preview.title}</h4>
                 <span className="text-xs font-mono text-slate-500">{preview.timestamp}</span>
              </div>
              <p className="text-xs text-slate-600 mb-2">{preview.content}</p>
              <div className="flex gap-1 flex-wrap">
                 {preview.characterIds?.length > 0 ? (
                    <span className="text-xs text-amber-600 bg-amber-50 px-1 rounded">涉及 {preview.characterIds.length} 人</span>
                 ) : (
                    preview.involvedCharacterNames?.map((n: string) => <span key={n} className="text-xs text-slate-500 bg-slate-100 px-1 rounded">{n}</span>)
                 )}
              </div>
           </div>
        </div>
      );
    }

    return (
      <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 mb-4">
        <div className="flex items-center text-amber-800 font-bold text-sm mb-3">
          <Sparkles size={14} className="mr-1.5" /> AI 生成结果预览
        </div>
        <div className="mb-4">
          {content}
        </div>
        <div className="flex gap-3">
          <button onClick={onApply} className="flex-1 bg-amber-500 hover:bg-amber-600 text-white py-2 rounded-lg text-sm font-bold flex items-center justify-center shadow-sm">
            <Check size={14} className="mr-1.5" /> 确认使用
          </button>
          <button onClick={onDiscard} className="flex-1 bg-white border border-amber-200 text-amber-800 hover:bg-amber-50 py-2 rounded-lg text-sm font-bold">
            放弃
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-screen bg-slate-50 text-slate-800 font-sans">
      {/* Sidebar */}
      <nav className="w-16 lg:w-20 xl:w-64 bg-primary text-slate-300 flex flex-col justify-between shrink-0 z-20 shadow-xl transition-all">
        <div>
          <div className="h-16 flex items-center justify-center xl:justify-start xl:px-6 border-b border-slate-700/50 bg-slate-900/50">
            <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center text-white shadow-lg shadow-accent/20">
              <Sparkles size={18} />
            </div>
            <span className="hidden xl:block ml-3 font-bold text-white text-lg tracking-tight">WorldWeaver</span>
          </div>
          <div className="mt-6 space-y-2 px-2">
            {[
              { id: 'dashboard', icon: LayoutDashboard, label: '总览' },
              { id: 'characters', icon: Users, label: '角色卡' },
              { id: 'relationships', icon: Share2, label: '关系网' },
              { id: 'timeline', icon: Calendar, label: '剧情线' },
              { id: 'settings', icon: Settings, label: '设置' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id as ViewMode)}
                className={`w-full flex items-center justify-center xl:justify-start p-3 rounded-xl transition-all duration-200 group relative ${
                  view === item.id ? 'bg-accent text-white shadow-md shadow-accent/20' : 'hover:bg-slate-700/50 hover:text-white'
                }`}
              >
                <item.icon size={20} />
                <span className="hidden xl:block ml-3 text-sm font-medium">{item.label}</span>
                <div className="absolute left-full ml-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 xl:hidden pointer-events-none whitespace-nowrap z-50 transition-opacity">
                  {item.label}
                </div>
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 border-t border-slate-700/50">
          <div className="text-[10px] text-slate-500 text-center xl:text-left font-mono">
             <span className="hidden xl:inline">Local v1.0</span>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col relative">
        {/* Onboarding Overlay */}
        {showOnboarding && (
          <div className="absolute inset-0 z-50 bg-slate-900/90 text-white flex items-center justify-center p-8 backdrop-blur-md animate-in fade-in duration-300">
            <div className="max-w-2xl bg-slate-800 border border-slate-700 p-8 rounded-2xl shadow-2xl">
              <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center mb-6 shadow-lg shadow-accent/30">
                 <Sparkles size={24} className="text-white"/>
              </div>
              <h1 className="text-3xl font-bold mb-4">欢迎来到 WorldWeaver</h1>
              <p className="mb-8 text-lg leading-relaxed text-slate-300">
                这是一个极简主义的 AI 辅助世界构建工具。
                <ul className="mt-4 space-y-3 text-base text-slate-400">
                  <li className="flex items-center"><Check size={16} className="text-accent mr-2"/> <strong>角色卡</strong>：AI 辅助生成人设，支持自定义头像。</li>
                  <li className="flex items-center"><Check size={16} className="text-accent mr-2"/> <strong>关系网</strong>：可视化交互图谱，支持 AI 文本分析。</li>
                  <li className="flex items-center"><Check size={16} className="text-accent mr-2"/> <strong>剧情线</strong>：多泳道看板模式，自由编排故事线。</li>
                </ul>
              </p>
              <button 
                onClick={() => setShowOnboarding(false)}
                className="bg-accent hover:bg-blue-600 text-white px-8 py-3 rounded-xl font-bold transition-all hover:scale-105 shadow-lg shadow-accent/20"
              >
                开始创作
              </button>
            </div>
          </div>
        )}

        {/* Views */}
        <div className="flex-1 w-full h-full relative overflow-hidden">
          
          {/* DASHBOARD VIEW */}
          {view === 'dashboard' && (
            <div className="absolute inset-0 flex flex-col lg:flex-row">
              {/* Left: Graph */}
              <div className="flex-1 bg-slate-100 relative flex flex-col">
                <div className="absolute top-4 left-4 z-10 pointer-events-none">
                   <h2 className="text-2xl font-bold text-slate-800 drop-shadow-sm">世界总览</h2>
                   <p className="text-sm text-slate-500 font-medium">交互式关系图谱</p>
                </div>
                <div className="absolute top-4 right-4 z-10 flex gap-2">
                  <button onClick={() => { resetModals(); setIsCharModalOpen(true); }} className="bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 text-xs font-bold flex items-center"><Plus size={14} className="mr-1"/> 角色</button>
                  <button onClick={() => { resetModals(); setIsRelModalOpen(true); }} className="bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 text-xs font-bold flex items-center"><Plus size={14} className="mr-1"/> 关系</button>
                </div>
                <div className="flex-1 w-full h-full">
                   <RelationshipGraph 
                      characters={data.characters} 
                      relationships={data.relationships}
                      selectedCharacterId={selectedCharacterId}
                      onSelectCharacter={setSelectedCharacterId}
                    />
                </div>
              </div>

              {/* Right: Info Panel */}
              <div className="w-full lg:w-96 bg-white border-l border-slate-200 shadow-xl z-20 flex flex-col h-[40vh] lg:h-full transition-all">
                <SidePanel />
              </div>
            </div>
          )}

          {/* CHARACTERS VIEW */}
          {view === 'characters' && (
            <div className="h-full overflow-y-auto p-6 lg:p-10 bg-slate-50">
              <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-3xl font-bold text-slate-800">角色名册</h2>
                  <button 
                    onClick={() => { resetModals(); setIsCharModalOpen(true); }}
                    className="bg-primary hover:bg-slate-700 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all active:scale-95"
                  >
                    <Plus size={18} /> 新建角色
                  </button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {data.characters.map(char => (
                    <div key={char.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group cursor-pointer" onClick={() => openEditChar(char)}>
                      <div className="h-24 bg-gradient-to-r from-slate-100 to-slate-200 relative">
                        <div className="absolute inset-0 opacity-50" style={{backgroundColor: char.color}}></div>
                        <div className="absolute -bottom-8 left-6">
                          <div className="w-16 h-16 rounded-2xl border-4 border-white shadow-md bg-white overflow-hidden">
                             {char.avatarUrl ? (
                               <img src={char.avatarUrl} className="w-full h-full object-cover" alt="" />
                             ) : (
                               <div className="w-full h-full flex items-center justify-center font-bold text-2xl text-white" style={{backgroundColor: char.color}}>{char.name[0]}</div>
                             )}
                          </div>
                        </div>
                        <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                           <button onClick={(e) => { e.stopPropagation(); deleteItem('char', char.id); }} className="p-1.5 bg-white/90 hover:bg-red-50 text-red-500 rounded-lg shadow-sm"><Trash2 size={14}/></button>
                        </div>
                      </div>
                      <div className="pt-10 px-6 pb-6">
                        <h3 className="font-bold text-xl text-slate-800 mb-2">{char.name}</h3>
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {char.tags.map(tag => <span key={tag} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs font-medium rounded-md">{tag}</span>)}
                        </div>
                        <p className="text-sm text-slate-500 line-clamp-3 leading-relaxed">{char.description || "暂无描述..."}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* RELATIONSHIPS VIEW */}
          {view === 'relationships' && (
            <div className="h-full overflow-y-auto p-6 lg:p-10 bg-slate-50">
              <div className="max-w-5xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-3xl font-bold text-slate-800">关系分类</h2>
                  <button 
                    onClick={() => { resetModals(); setIsRelModalOpen(true); }}
                    className="bg-primary hover:bg-slate-700 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20"
                  >
                    <Plus size={18} /> 添加关系
                  </button>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50/50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="p-5">源角色</th>
                        <th className="p-5">关系类型</th>
                        <th className="p-5">目标角色</th>
                        <th className="p-5 text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.relationships.map(rel => {
                        const source = data.characters.find(c => c.id === rel.sourceId);
                        const target = data.characters.find(c => c.id === rel.targetId);
                        if (!source || !target) return null;
                        return (
                          <tr key={rel.id} className="hover:bg-slate-50 transition-colors group">
                            <td className="p-5 font-bold text-slate-700 flex items-center gap-3">
                               <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden">
                                  {source.avatarUrl ? <img src={source.avatarUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full" style={{backgroundColor: source.color}}/>}
                               </div>
                               {source.name}
                            </td>
                            <td className="p-5">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white border shadow-sm" style={{ borderColor: rel.color || '#cbd5e1', color: rel.color ? '#1e293b' : '#64748b' }}>
                                <div className="w-1.5 h-1.5 rounded-full mr-2" style={{ backgroundColor: rel.color || '#cbd5e1' }}/>
                                {rel.label}
                              </span>
                            </td>
                            <td className="p-5 font-bold text-slate-700">
                               <div className="flex items-center gap-3">
                                 <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden">
                                    {target.avatarUrl ? <img src={target.avatarUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full" style={{backgroundColor: target.color}}/>}
                                 </div>
                                 {target.name}
                               </div>
                            </td>
                            <td className="p-5 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openEditRel(rel)} className="text-accent hover:bg-blue-50 p-2 rounded mr-1"><Edit size={16}/></button>
                              <button onClick={() => deleteItem('rel', rel.id)} className="text-red-400 hover:bg-red-50 p-2 rounded"><Trash2 size={16}/></button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TIMELINE VIEW (KANBAN STYLE) */}
          {view === 'timeline' && (
            <div className="h-full flex flex-col overflow-hidden bg-slate-50">
               <div className="flex-shrink-0 p-6 flex justify-between items-center border-b border-slate-200 bg-white shadow-sm z-10">
                  <h2 className="text-2xl font-bold text-slate-800">剧情编排板</h2>
                  <div className="flex gap-2">
                     <button 
                      onClick={openAddLane}
                      className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg flex items-center gap-2 font-medium"
                    >
                      <Plus size={18} /> 新增剧情线
                    </button>
                    <button 
                      onClick={() => { resetModals(); setIsEventModalOpen(true); }}
                      className="bg-primary hover:bg-slate-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg shadow-primary/20"
                    >
                      <Plus size={18} /> 添加事件卡片
                    </button>
                  </div>
               </div>
               
               <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
                 <div className="flex gap-6 h-full pb-2">
                   {data.lanes.map(lane => (
                     <div 
                       key={lane.id} 
                       className="flex-shrink-0 w-80 bg-slate-100 rounded-xl flex flex-col border border-slate-200 h-full shadow-sm"
                       onDragOver={handleDragOver}
                       onDrop={(e) => handleDrop(e, lane.id)}
                     >
                       {/* Lane Header */}
                       <div className="p-4 flex justify-between items-center border-b border-slate-200/50 bg-slate-50 rounded-t-xl sticky top-0 z-10">
                          <h3 className="font-bold text-slate-700 truncate text-lg" title={lane.name}>{lane.name}</h3>
                          <div className="flex items-center gap-1">
                             <button onClick={() => openEditLane(lane.id, lane.name)} className="p-1 hover:bg-slate-200 rounded text-slate-500"><Edit size={14}/></button>
                             <button onClick={() => deleteLane(lane.id)} className="p-1 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded"><Trash2 size={14}/></button>
                          </div>
                       </div>
                       
                       {/* Lane Content with Vertical Timeline Visual */}
                       <div className="flex-1 overflow-y-auto p-0 relative">
                          {/* The Vertical Timeline Line */}
                          <div className="absolute left-8 top-4 bottom-4 w-0.5 bg-slate-300"></div>

                          <div className="space-y-4 p-4 relative z-0">
                            {data.events
                              .filter(e => e.laneId === lane.id)
                              .sort((a,b) => a.order - b.order)
                              .map((event, idx) => (
                                <div 
                                  key={event.id}
                                  draggable
                                  onDragStart={(e) => handleDragStart(e, event.id)}
                                  onClick={() => openEditEvent(event)}
                                  className="relative pl-10 cursor-grab active:cursor-grabbing group"
                                >
                                   {/* Node on Line */}
                                   <div className="absolute left-[13px] top-4 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm z-10" style={{backgroundColor: event.color}}></div>
                                   
                                   {/* Card */}
                                   <div className="bg-white p-3 rounded-lg shadow-sm border border-slate-200 hover:shadow-md transition-all group-hover:border-accent/30 relative">
                                      <div className="flex justify-between items-start mb-1">
                                         <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">{event.timestamp}</span>
                                         <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button 
                                              onClick={(e) => {
                                                 e.stopPropagation();
                                                 setData(prev => ({
                                                   ...prev,
                                                   events: prev.events.map(ev => {
                                                     if (ev.id === event.id) return { ...ev, order: ev.order - 1.5 }; // move up logical
                                                     return ev;
                                                   }).sort((a,b) => a.order - b.order).map((ev, i) => ({...ev, order: i})) // re-normalize
                                                 }))
                                              }}
                                              className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-accent"
                                            >
                                              <ChevronUp size={14}/>
                                            </button>
                                            <button 
                                               onClick={(e) => {
                                                 e.stopPropagation();
                                                 setData(prev => ({
                                                   ...prev,
                                                   events: prev.events.map(ev => {
                                                     if (ev.id === event.id) return { ...ev, order: ev.order + 1.5 }; // move down logical
                                                     return ev;
                                                   }).sort((a,b) => a.order - b.order).map((ev, i) => ({...ev, order: i})) // re-normalize
                                                 }))
                                              }}
                                              className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-accent"
                                            >
                                              <ChevronDown size={14}/>
                                            </button>
                                         </div>
                                      </div>
                                      <h4 className="font-bold text-slate-800 text-sm mb-1 leading-snug">{event.title}</h4>
                                      <p className="text-xs text-slate-500 line-clamp-2 mb-2">{event.content}</p>
                                      <div className="flex flex-wrap gap-1">
                                         {event.characterIds.map(cid => {
                                             const c = data.characters.find(char => char.id === cid);
                                             return c ? <div key={cid} className="w-1.5 h-1.5 rounded-full" style={{backgroundColor: c.color}} title={c.name}/> : null;
                                         })}
                                      </div>
                                   </div>
                                </div>
                              ))}
                          </div>
                          
                          {data.events.filter(e => e.laneId === lane.id).length === 0 && (
                             <div className="text-center py-8 text-slate-400 text-xs mx-4 mt-4 border-2 border-dashed border-slate-200 rounded-lg">
                                拖拽卡片至此<br/>或在此线添加
                             </div>
                          )}
                       </div>
                     </div>
                   ))}
                   
                   {/* Add Lane Button at end */}
                   <button 
                     onClick={openAddLane}
                     className="flex-shrink-0 w-12 bg-slate-100 hover:bg-slate-200 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
                   >
                     <Plus size={24} />
                   </button>
                 </div>
               </div>
            </div>
          )}

          {/* SETTINGS */}
          {view === 'settings' && (
             <div className="h-full overflow-y-auto p-10 bg-slate-50 flex justify-center">
                <div className="w-full max-w-2xl space-y-8">
                  <h2 className="text-3xl font-bold text-slate-800">设置</h2>
                  
                  <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                     <h3 className="text-xl font-bold mb-4 flex items-center"><Save className="mr-2"/> 数据管理</h3>
                     <p className="text-slate-500 mb-6">所有数据目前保存在此浏览器的 Local Storage 中。请定期导出备份。</p>
                     <div className="grid grid-cols-2 gap-4">
                        <button onClick={handleExport} className="flex items-center justify-center py-4 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-slate-700 transition-colors">
                          <Download className="mr-2"/> 导出备份
                        </button>
                        <label className="flex items-center justify-center py-4 bg-primary hover:bg-slate-700 text-white rounded-xl font-bold cursor-pointer transition-colors">
                          <Upload className="mr-2"/> 导入备份
                          <input type="file" className="hidden" accept=".json" onChange={handleImport}/>
                        </label>
                     </div>
                  </div>

                  <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                     <h3 className="text-xl font-bold mb-4 text-red-600">危险区域</h3>
                     <button onClick={() => { if(confirm("确定清除所有数据？此操作不可逆！")) { localStorage.clear(); window.location.reload(); } }} className="text-red-500 hover:bg-red-50 px-4 py-2 rounded-lg transition-colors">
                       重置所有数据
                     </button>
                  </div>
                </div>
             </div>
          )}

        </div>
      </main>

      {/* --- MODALS --- */}

      {/* LANE MODAL */}
      <Modal isOpen={isLaneModalOpen} onClose={() => setIsLaneModalOpen(false)} title={editingLaneId ? "重命名剧情线" : "新增剧情线"}>
        <div>
           <Label>剧情线名称</Label>
           <Input 
             autoFocus
             placeholder="e.g. 主角成长线, 感情线" 
             value={tempLaneName} 
             onChange={e => setTempLaneName(e.target.value)} 
             onKeyDown={(e) => { if(e.key === 'Enter') saveLane(); }}
           />
        </div>
        <button onClick={saveLane} className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-slate-700 transition-all active:scale-95">
           保存
        </button>
      </Modal>

      {/* CHARACTER MODAL */}
      <Modal isOpen={isCharModalOpen} onClose={() => setIsCharModalOpen(false)} title={editingId ? "编辑角色" : "新建角色"}>
        {!editingId && (
          <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/50">
             <Label icon={Sparkles}>AI 辅助生成</Label>
             <div className="flex gap-2 mb-2">
               <Input placeholder="输入描述 (e.g. 一个冷酷的赛博朋克杀手)" value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} />
               <button onClick={handleAiCharGen} disabled={isLoading} className="bg-indigo-600 text-white px-4 rounded-lg font-medium text-sm disabled:opacity-50 min-w-[80px]">
                 {isLoading ? '...' : '生成'}
               </button>
             </div>
             <AiPreviewBox onApply={applyAiChar} onDiscard={() => { setAiPreviewData(null); setAiPrompt(""); }} />
          </div>
        )}

        <div className="flex gap-4 items-start">
           <div className="w-24 h-24 shrink-0 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center overflow-hidden relative group cursor-pointer hover:border-accent hover:bg-blue-50 transition-colors">
              {tempChar.avatarUrl ? (
                <img src={tempChar.avatarUrl} className="w-full h-full object-cover" />
              ) : (
                <Camera className="text-slate-400 mb-1" />
              )}
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                更换头像
              </div>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
           </div>
           <div className="flex-1 space-y-4">
             <div>
               <Label>姓名</Label>
               <Input value={tempChar.name} onChange={e => setTempChar({...tempChar, name: e.target.value})} />
             </div>
             <div>
               <Label>代表色</Label>
               <div className="flex gap-2 flex-wrap">
                  {PRESET_COLORS.map(c => (
                    <button key={c} onClick={() => setTempChar({...tempChar, color: c})} className={`w-6 h-6 rounded-full ring-2 ring-offset-1 transition-all ${tempChar.color === c ? 'ring-slate-800 scale-110' : 'ring-transparent hover:scale-110'}`} style={{backgroundColor: c}} />
                  ))}
               </div>
             </div>
           </div>
        </div>

        <div>
           <Label>简介 & 背景</Label>
           <TextArea rows={4} value={tempChar.description} onChange={e => setTempChar({...tempChar, description: e.target.value})} />
        </div>
        <div>
           <Label>标签 (逗号分隔)</Label>
           <Input value={tempChar.tags?.join(', ')} onChange={e => setTempChar({...tempChar, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean)})} />
        </div>
        
        <button onClick={saveCharacter} className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-slate-700 transition-all active:scale-95">
          {editingId ? '保存修改' : '创建角色'}
        </button>
      </Modal>

      {/* RELATION MODAL */}
      <Modal isOpen={isRelModalOpen} onClose={() => setIsRelModalOpen(false)} title={editingId ? "编辑关系" : "添加关系"}>
        {!editingId && (
          <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/50">
             <Label icon={Sparkles}>AI 批量分析文本</Label>
             <TextArea placeholder="粘贴小说正文，AI 自动提取人物关系..." className="h-20 mb-2" value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} />
             {aiPreviewData ? (
               <AiPreviewBox onApply={applyAiRel} onDiscard={() => { setAiPreviewData(null); setAiPrompt(""); }} />
             ) : (
               <button onClick={handleAiRelGen} disabled={isLoading} className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                 {isLoading ? '正在分析...' : '分析关系'}
               </button>
             )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
           <div>
             <Label>源角色</Label>
             <div className="relative">
               <select className="w-full p-2.5 bg-white border border-slate-300 rounded-lg appearance-none text-slate-900" value={tempRel.sourceId} onChange={e => setTempRel({...tempRel, sourceId: e.target.value})}>
                 <option value="">选择...</option>
                 {data.characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
               </select>
             </div>
           </div>
           <div>
             <Label>目标角色</Label>
             <div className="relative">
               <select className="w-full p-2.5 bg-white border border-slate-300 rounded-lg appearance-none text-slate-900" value={tempRel.targetId} onChange={e => setTempRel({...tempRel, targetId: e.target.value})}>
                 <option value="">选择...</option>
                 {data.characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
               </select>
             </div>
           </div>
        </div>
        <div>
           <Label>关系名称</Label>
           <Input placeholder="e.g. 父亲, 宿敌, 恋人" value={tempRel.label} onChange={e => setTempRel({...tempRel, label: e.target.value})} />
        </div>
        <div>
           <Label icon={Palette}>连线颜色 (分类)</Label>
           <div className="flex gap-2 flex-wrap">
              {RELATIONSHIP_COLORS.map(c => (
                <button key={c} onClick={() => setTempRel({...tempRel, color: c})} className={`w-6 h-6 rounded border border-slate-200 transition-all ${tempRel.color === c ? 'ring-2 ring-slate-800 scale-110' : ''}`} style={{backgroundColor: c}} />
              ))}
           </div>
        </div>
        <button onClick={saveRelation} className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-slate-700 transition-all active:scale-95">
           保存关系
        </button>
      </Modal>

      {/* EVENT MODAL */}
      <Modal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} title={editingId ? "编辑剧情" : "添加事件"}>
        {!editingId && (
          <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/50">
             <Label icon={Sparkles}>AI 剧情构思</Label>
             <div className="flex gap-2 mb-2">
               <Input placeholder="简述剧情想法..." value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} />
               <button onClick={handleAiEventGen} disabled={isLoading} className="bg-indigo-600 text-white px-4 rounded-lg font-medium text-sm disabled:opacity-50 min-w-[80px]">
                 {isLoading ? '...' : '生成'}
               </button>
             </div>
             <AiPreviewBox onApply={applyAiEvent} onDiscard={() => { setAiPreviewData(null); setAiPrompt(""); }} />
          </div>
        )}

        <div>
           <Label>事件标题</Label>
           <Input value={tempEvent.title} onChange={e => setTempEvent({...tempEvent, title: e.target.value})} />
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
             <Label>时间点</Label>
             <Input placeholder="e.g. 2077年, 第一天" value={tempEvent.timestamp} onChange={e => setTempEvent({...tempEvent, timestamp: e.target.value})} />
          </div>
          <div>
             <Label>所属剧情线</Label>
             <select 
               className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900"
               value={tempEvent.laneId} 
               onChange={e => setTempEvent({...tempEvent, laneId: e.target.value})}
             >
               {data.lanes.map(l => (
                 <option key={l.id} value={l.id}>{l.name}</option>
               ))}
             </select>
          </div>
        </div>

        <div>
           <Label>内容详情</Label>
           <TextArea rows={5} value={tempEvent.content} onChange={e => setTempEvent({...tempEvent, content: e.target.value})} />
        </div>
        <div>
           <Label>参与角色</Label>
           <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg max-h-32 overflow-y-auto">
              {data.characters.map(c => {
                 const selected = tempEvent.characterIds?.includes(c.id);
                 return (
                   <button 
                     key={c.id} 
                     onClick={() => {
                        const ids = tempEvent.characterIds || [];
                        setTempEvent({ ...tempEvent, characterIds: selected ? ids.filter(i => i !== c.id) : [...ids, c.id] });
                     }}
                     className={`px-2 py-1 text-xs rounded-full border transition-all ${selected ? 'bg-accent text-white border-accent' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
                   >
                     {c.name}
                   </button>
                 );
              })}
           </div>
        </div>
        <div>
           <Label>卡片颜色</Label>
           <div className="flex gap-2 flex-wrap">
              {PRESET_COLORS.map(c => (
                <button key={c} onClick={() => setTempEvent({...tempEvent, color: c})} className={`w-6 h-6 rounded-full ring-2 ring-offset-1 transition-all ${tempEvent.color === c ? 'ring-slate-800' : 'ring-transparent'}`} style={{backgroundColor: c}} />
              ))}
           </div>
        </div>
        <button onClick={saveEvent} className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-slate-700 transition-all active:scale-95">
           保存事件
        </button>
      </Modal>

    </div>
  );
}
