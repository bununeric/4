import React, { useState, useEffect, useMemo } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from './supabaseClient';
import { 
  UserCog, Calendar, CheckSquare, AlertTriangle, 
  ShieldCheck, Trash2, Edit2, // 新增 Edit2 (編輯圖示)
  Clock, AlertCircle, Mail, RefreshCw, Plus, Repeat, Archive, Sparkles, FileText, Printer,
  CheckCircle2, PartyPopper, Zap, ArrowRight, CalendarPlus, PieChart, Trophy, Lock, KeyRound, 
  Home, Save
} from 'lucide-react';

// ==========================================
// 1. 後台 (AdminDashboard)
// ==========================================
function AdminDashboard() {
  const ADMIN_PASSWORD = "520322413"; 
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [inputPassword, setInputPassword] = useState("");
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  // 控制 Modal 顯示
  const [showModal, setShowModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const todayStr = new Date().toISOString().split('T')[0];

  // 編輯模式狀態
  const [isEditing, setIsEditing] = useState(false); // 是否正在編輯
  const [editingId, setEditingId] = useState(null);  // 正在編輯哪一筆 ID

  // 表單資料
  const [formData, setFormData] = useState({ name: '', owner: '', startDate: '', endDate: '', isRecurring: false, tasks: [] });
  const [newTaskInput, setNewTaskInput] = useState({ text: '', deadline: '' });

  useEffect(() => {
    if (isAuthenticated) {
      fetchProjects();
      const channel = supabase.channel('admin_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => { fetchProjects(); })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, [isAuthenticated]);

  const fetchProjects = async () => {
    const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: true });
    if (!error && data) setProjects(data.map(row => ({ ...row.data, db_id: row.id })));
  };

  const saveToCloud = async (projectData, dbId = null) => {
    if (dbId) await supabase.from('projects').update({ data: projectData }).eq('id', dbId);
    else await supabase.from('projects').insert([{ data: projectData }]);
  };

  const handleLogin = () => {
    if (inputPassword === ADMIN_PASSWORD) setIsAuthenticated(true);
    else { alert("密碼錯誤"); setInputPassword(""); }
  };

  // --- 開啟新增模式 ---
  const openAddModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormData({ name: '', owner: '', startDate: '', endDate: '', isRecurring: false, tasks: [] });
    setShowModal(true);
  };

  // --- 開啟編輯模式 (新功能) ---
  const openEditModal = (project) => {
    setIsEditing(true);
    setEditingId(project.id);
    // 把目前的資料填入表單
    setFormData({
      name: project.name,
      owner: project.owner,
      startDate: project.startDate,
      endDate: project.endDate,
      isRecurring: project.isRecurring || false,
      tasks: project.tasks || []
    });
    setShowModal(true);
  };

  // --- 提交表單 (新增或更新) ---
  const handleSubmit = async () => {
    if (!formData.name) return;
    
    if (isEditing) {
      // 編輯模式：更新舊資料
      const target = projects.find(p => p.id === editingId);
      if (target) {
        const updatedProject = { ...formData, id: editingId }; // ID 不變
        const { db_id } = target; // 這是 Supabase 的 ID
        await saveToCloud(updatedProject, db_id);
      }
    } else {
      // 新增模式
      const projectPayload = { ...formData, id: Date.now() }; 
      await saveToCloud(projectPayload);
    }

    setShowModal(false);
    setFormData({ name: '', owner: '', startDate: '', endDate: '', isRecurring: false, tasks: [] });
  };

  const handleDeleteProject = async (projectId) => {
    if (!confirm("確定要刪除此專案嗎？")) return;
    const target = projects.find(p => p.id === projectId);
    if (target && target.db_id) await supabase.from('projects').delete().eq('id', target.db_id);
  };

  const handleToggleTask = async (projectId, taskId) => {
    const target = projects.find(p => p.id === projectId);
    if (!target) return;
    const updatedProject = { ...target, tasks: target.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t) };
    const { db_id, ...cleanData } = updatedProject;
    await saveToCloud(cleanData, db_id);
  };

  // 任務操作
  const handleAddTaskToForm = () => {
    if (!newTaskInput.text || !newTaskInput.deadline) return;
    setFormData({ ...formData, tasks: [...formData.tasks, { id: Date.now(), text: newTaskInput.text, deadline: newTaskInput.deadline, completed: false }] });
    setNewTaskInput({ text: '', deadline: '' });
  };
  const removeTaskFromForm = (idx) => {
    const newTasks = formData.tasks.filter((_, i) => i !== idx);
    setFormData({ ...formData, tasks: newTasks });
  };

  // ... (月結算等邏輯保持不變) ...
  const handleMonthlySettlement = async () => {
    if (!confirm("確定要進行「月結算」嗎？")) return;
    for (const p of projects) {
      const progress = calculateProgress(p.tasks);
      if (progress === 100) {
        if (p.isRecurring) {
          const nextStart = new Date(p.startDate); nextStart.setMonth(nextStart.getMonth() + 1);
          const nextEnd = new Date(p.endDate); nextEnd.setMonth(nextEnd.getMonth() + 1);
          const nextTasks = p.tasks.map(t => ({ ...t, deadline: new Date(new Date(t.deadline).setMonth(new Date(t.deadline).getMonth() + 1)).toISOString().split('T')[0], completed: false, explanation: '' }));
          const newP = { ...p, id: Date.now() + Math.random(), startDate: nextStart.toISOString().split('T')[0], endDate: nextEnd.toISOString().split('T')[0], tasks: nextTasks };
          await saveToCloud(newP);
          if (p.db_id) await supabase.from('projects').delete().eq('id', p.db_id);
        } else {
          if (p.db_id) await supabase.from('projects').delete().eq('id', p.db_id);
        }
      }
    }
    alert(`月結算完成！`);
  };

  const calculateProgress = (tasks) => (!tasks || tasks.length === 0) ? 0 : Math.round((tasks.filter(t => t.completed).length / tasks.length) * 100);
  const checkStatus = (deadline, completed) => {
    if (completed) return 'ok';
    if (deadline < todayStr) return 'overdue';
    const diffDays = Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24));
    return (diffDays <= 3 && diffDays >= 0) ? 'warning' : 'normal';
  };
  const dashboardStats = useMemo(() => {
    let totalProjects = projects.length, overdueTasks = 0, warningTasks = 0, completedProjects = 0;
    projects.forEach(p => {
      if (calculateProgress(p.tasks) === 100) completedProjects++;
      p.tasks.forEach(t => {
        const status = checkStatus(t.deadline, t.completed);
        if (status === 'overdue') overdueTasks++;
        if (status === 'warning') warningTasks++;
      });
    });
    return { totalProjects, overdueTasks, warningTasks, completedProjects };
  }, [projects]);
  const handlePrint = () => window.print();
  const openGmail = (owner, taskName, status) => {
    const subject = encodeURIComponent(`[園務提醒] ${taskName}`);
    const body = encodeURIComponent(`${owner} 老師好，任務「${taskName}」需要關注。`);
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=&su=${subject}&body=${body}`, '_blank');
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-sm border-t-4 border-emerald-600">
          <div className="text-center mb-6">
            <div className="bg-emerald-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-600"><Lock size={32} /></div>
            <h2 className="text-2xl font-bold text-slate-800">園務決策中心</h2>
            <p className="text-slate-500 text-sm mt-1">請輸入管理密碼</p>
          </div>
          <div className="space-y-4">
            <div className="relative">
              <KeyRound className="absolute left-3 top-3 text-slate-400" size={20}/>
              <input type="password" value={inputPassword} onChange={(e) => setInputPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} placeholder="密碼" className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"/>
            </div>
            <button onClick={handleLogin} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-colors shadow-lg shadow-emerald-200">解鎖進入</button>
            <button onClick={() => navigate('/')} className="w-full text-slate-400 text-sm hover:text-slate-600 py-2">← 回到前台</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans pb-10 print:bg-white">
      {/* 後台表頭 */}
      <div className="bg-emerald-800 text-white shadow-md sticky top-0 z-20 print:hidden">
        <div className="w-full px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-700 p-2 rounded-lg"><ShieldCheck size={24} className="text-white" /></div>
            <div><h1 className="text-xl font-bold tracking-wide">園務決策中心</h1><p className="text-xs text-emerald-200 opacity-80">Admin Dashboard</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
             <button onClick={fetchProjects} className="p-2 bg-emerald-700 rounded hover:bg-emerald-600" title="同步資料"><RefreshCw size={16}/></button>
             <button onClick={() => setShowReportModal(true)} className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 px-3 py-1.5 rounded transition-colors shadow-sm border border-blue-500 font-bold"><FileText size={16} /> 報表</button>
             <button onClick={openAddModal} className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded transition-colors shadow-sm border border-emerald-500"><Plus size={16} /> 新增</button>
             <button onClick={handleMonthlySettlement} className="flex items-center gap-1 bg-amber-600 hover:bg-amber-500 px-3 py-1.5 rounded transition-colors shadow-sm font-bold text-white border border-amber-500"><Archive size={16} /> 月結</button>
             <div className="w-px h-6 bg-emerald-600/50 mx-2"></div>
             <button onClick={() => navigate('/')} className="bg-emerald-900/50 hover:bg-emerald-900 text-emerald-100 px-3 py-1.5 rounded flex items-center gap-2 transition-colors border border-emerald-700/50 font-medium"><Home size={16} /> 回前台</button>
          </div>
        </div>
      </div>

      <div className="w-full px-6 py-8 space-y-8 print:hidden">
        {/* 1. 數據總覽 - 響應式 Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
           <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200"><p className="text-slate-500 font-medium text-sm">總監管專案</p><div className="text-4xl font-bold text-slate-800 mt-2">{dashboardStats.totalProjects}</div></div>
           <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200"><p className="text-emerald-600 font-medium text-sm">本月已結案</p><div className="text-4xl font-bold text-emerald-600 mt-2">{dashboardStats.completedProjects}</div></div>
           <div className="bg-red-50 p-6 rounded-xl shadow-sm border border-red-100 ring-1 ring-red-200"><div className="flex justify-between items-start"><div><p className="text-red-700 font-bold text-sm">逾期滯留</p><div className="text-4xl font-bold text-red-700 mt-2">{dashboardStats.overdueTasks}</div></div><AlertCircle className="text-red-400 w-8 h-8" /></div></div>
           <div className="bg-amber-50 p-6 rounded-xl shadow-sm border border-amber-100"><div className="flex justify-between items-start"><div><p className="text-amber-700 font-bold text-sm">3日內急迫</p><div className="text-4xl font-bold text-amber-700 mt-2">{dashboardStats.warningTasks}</div></div><Clock className="text-amber-400 w-8 h-8" /></div></div>
        </div>

        {/* 2. 專案列表 - 這裡使用 grid-cols-1 (手機) md:grid-cols-2 (平板) lg:grid-cols-3 (電腦) */}
        <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800 border-l-4 border-emerald-600 pl-3">專案進度審核</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => {
             const progress = calculateProgress(project.tasks);
             const isCompleted = progress === 100;
             return (
               <div key={project.id} className={`flex flex-col bg-white rounded-xl shadow-sm border overflow-hidden transition-all h-full ${isCompleted ? 'border-emerald-200 opacity-80' : 'border-slate-200 hover:shadow-md'}`}>
                 <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex justify-between items-start">
                   <div className="flex-1">
                       <h3 className="text-lg font-bold text-slate-800 flex flex-wrap items-center gap-2">
                         {project.name}
                         {project.isRecurring && <span className="bg-purple-100 text-purple-700 text-xs px-2 py-1 rounded flex items-center gap-1 border border-purple-200"><Repeat size={10}/></span>}
                         {isCompleted && <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-1 rounded-full border border-emerald-200">已結案</span>}
                       </h3>
                       <div className="flex flex-col gap-1 mt-2 text-sm text-slate-500">
                         <span className="flex items-center gap-1"><UserCog size={14} /> {project.owner}</span>
                         <span className="flex items-center gap-1"><Calendar size={14} /> {project.startDate} ~ {project.endDate}</span>
                       </div>
                   </div>
                   <div className="flex gap-1">
                      {/* 編輯按鈕 */}
                      <button onClick={() => openEditModal(project)} className="text-slate-300 hover:text-blue-500 p-2"><Edit2 size={18} /></button>
                      {/* 刪除按鈕 */}
                      <button onClick={() => handleDeleteProject(project.id)} className="text-slate-300 hover:text-red-500 p-2"><Trash2 size={18} /></button>
                   </div>
                 </div>
                 
                 {/* 進度條 */}
                 <div className="px-6 py-2 bg-white flex items-center gap-3">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full transition-all duration-500 ${isCompleted ? 'bg-emerald-500' : 'bg-blue-600'}`} style={{ width: `${progress}%` }}></div></div>
                    <span className="text-xs font-bold text-slate-400">{progress}%</span>
                 </div>

                 {/* 任務表格 (捲動區) */}
                 <div className="flex-1 overflow-y-auto max-h-60 border-t border-slate-50">
                   <table className="w-full text-sm text-left">
                     <thead className="bg-slate-50 text-slate-500 font-medium sticky top-0 z-10 border-b border-slate-100"><tr><th className="px-4 py-2 w-10 text-center"></th><th className="px-4 py-2">細項</th><th className="px-4 py-2 w-20 text-center">期限</th></tr></thead>
                     <tbody className="divide-y divide-slate-100">
                       {project.tasks.map(task => {
                         const status = checkStatus(task.deadline, task.completed);
                         return (
                           <tr key={task.id} className="hover:bg-slate-50 transition-colors">
                             <td className="px-4 py-2 text-center"><button onClick={() => handleToggleTask(project.id, task.id)} className={`transform transition-transform active:scale-95 ${task.completed ? 'text-emerald-500' : 'text-slate-300 hover:text-emerald-400'}`}>{task.completed ? <CheckSquare size={18} /> : <div className="w-4 h-4 border-2 border-current rounded mx-auto" />}</button></td>
                             <td className={`px-4 py-2 ${task.completed ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}`}>{task.text}{task.explanation && !task.completed && <div className="mt-1 text-xs text-red-600 bg-red-50 p-1 rounded border border-red-100 flex items-start gap-1"><AlertTriangle size={10} className="mt-0.5"/> {task.explanation}</div>}</td>
                             <td className="px-4 py-2 text-center text-xs">
                               <div className="font-mono text-slate-500">{task.deadline.slice(5)}</div>
                               {status === 'overdue' && <span className="text-red-500 font-bold">逾期</span>}
                               {status === 'warning' && <span className="text-amber-500 font-bold">急</span>}
                             </td>
                           </tr>
                         )
                       })}
                     </tbody>
                   </table>
                 </div>
               </div>
             )
          })}
        </div>
      </div>

      {/* 報表 Modal */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 print:p-0 print:static print:bg-white print:block">
          <div className="bg-white w-full max-w-4xl rounded-xl shadow-2xl max-h-[90vh] overflow-y-auto flex flex-col print:shadow-none print:max-h-none print:overflow-visible print:w-full">
            <div className="p-8 border-b-2 border-slate-800 bg-slate-50 print:bg-white print:border-b-4">
              <div className="flex justify-between items-start"><div><h2 className="text-3xl font-black text-slate-800 mb-2">新生幼兒園 園務執行月報表</h2><p className="text-slate-500 font-medium">報表生成日期: {new Date().toLocaleDateString()}</p></div><div className="text-right print:hidden"><button onClick={handlePrint} className="bg-slate-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-slate-900 mb-2"><Printer size={18} /> 列印 / 另存 PDF</button><button onClick={() => setShowReportModal(false)} className="block w-full text-slate-400 hover:text-slate-600 text-sm">關閉預覽</button></div></div>
            </div>
            <div className="p-8 space-y-8" id="report-content">
              {/* 報表內容省略重複部分，保持原樣 */}
               <div className="grid grid-cols-4 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50 print:bg-white print:border-2">
                <div><p className="text-xs text-slate-500 uppercase font-bold">總專案數</p><p className="text-2xl font-bold">{dashboardStats.totalProjects}</p></div>
                <div><p className="text-xs text-emerald-600 uppercase font-bold">已結案</p><p className="text-2xl font-bold text-emerald-600">{dashboardStats.completedProjects}</p></div>
                <div><p className="text-xs text-red-600 uppercase font-bold">逾期項目</p><p className="text-2xl font-bold text-red-600">{dashboardStats.overdueTasks}</p></div>
                <div><p className="text-xs text-blue-600 uppercase font-bold">總完成率</p><p className="text-2xl font-bold text-blue-600">{dashboardStats.totalProjects > 0 ? Math.round((dashboardStats.completedProjects / dashboardStats.totalProjects) * 100) : 0}%</p></div>
              </div>
              <div>
                <h3 className="text-lg font-bold border-l-4 border-slate-800 pl-3 mb-4">專案執行細項</h3>
                <table className="w-full text-sm text-left border-collapse">
                  <thead><tr className="border-b-2 border-slate-200"><th className="py-2 font-bold text-slate-600">專案名稱</th><th className="py-2 font-bold text-slate-600">負責人</th><th className="py-2 font-bold text-slate-600 text-center">進度</th><th className="py-2 font-bold text-slate-600">異常狀況</th></tr></thead>
                  <tbody>
                    {projects.map((p, idx) => (
                      <tr key={idx} className="border-b border-slate-100">
                        <td className="py-3 font-medium">{p.name}{p.isRecurring && <span className="ml-2 text-[10px] bg-slate-100 px-1 rounded border">循環</span>}</td>
                        <td className="py-3">{p.owner}</td>
                        <td className="py-3 text-center"><span className={`font-bold ${calculateProgress(p.tasks) === 100 ? 'text-emerald-600' : 'text-slate-600'}`}>{calculateProgress(p.tasks)}%</span></td>
                        <td className="py-3">{p.tasks.filter(t => !t.completed && t.deadline < todayStr).length > 0 ? <div className="space-y-1">{p.tasks.filter(t => !t.completed && t.deadline < todayStr).map(t => <div key={t.id} className="text-red-600 text-xs flex items-center gap-1"><AlertTriangle size={12}/> {t.text} (逾期)</div>)}</div> : <span className="text-emerald-500 text-xs flex items-center gap-1"><CheckSquare size={12}/> 正常</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-12 pt-8 border-t border-slate-200 flex justify-between text-sm text-slate-500 print:flex"><div className="w-1/3 border-t border-slate-400 pt-2 text-center">承辦人員簽章</div><div className="w-1/3 border-t border-slate-400 pt-2 text-center">園長簽章</div></div>
            </div>
          </div>
        </div>
      )}

      {/* 新增/編輯 Modal (共用) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 print:hidden">
          <div className="bg-white w-full max-w-2xl rounded-xl shadow-2xl max-h-[90vh] overflow-y-auto flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-emerald-50">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    {isEditing ? <><Edit2 className="text-blue-500"/> 編輯專案與任務</> : <><Sparkles className="text-emerald-500"/> 建立新專案</>}
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="text-xs font-bold text-slate-500">專案名稱</label><input type="text" className="w-full px-3 py-2 border rounded" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
                <div><label className="text-xs font-bold text-slate-500">指派負責人</label><input type="text" className="w-full px-3 py-2 border rounded" value={formData.owner} onChange={e => setFormData({...formData, owner: e.target.value})} /></div>
                <div><label className="text-xs font-bold text-slate-500">開始日期</label><input type="date" className="w-full px-3 py-2 border rounded" value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})} /></div>
                <div><label className="text-xs font-bold text-slate-500">結束日期</label><input type="date" className="w-full px-3 py-2 border rounded" value={formData.endDate} onChange={e => setFormData({...formData, endDate: e.target.value})} /></div>
              </div>
              <div className="flex items-center gap-2 bg-purple-50 p-3 rounded border border-purple-100"><input type="checkbox" checked={formData.isRecurring} onChange={e => setFormData({...formData, isRecurring: e.target.checked})} className="w-4 h-4 text-purple-600" /><label className="text-sm font-bold text-purple-800">設為每月循環專案</label></div>
              <div className="border-t pt-4">
                <label className="text-sm font-bold text-slate-700 mb-2 block">任務細項</label>
                <div className="flex gap-2 mb-3"><input type="text" placeholder="任務名稱..." className="flex-1 px-3 py-2 border rounded" value={newTaskInput.text} onChange={e => setNewTaskInput({...newTaskInput, text: e.target.value})} /><input type="date" className="w-36 px-3 py-2 border rounded text-sm" value={newTaskInput.deadline} onChange={e => setNewTaskInput({...newTaskInput, deadline: e.target.value})} /><button onClick={handleAddTaskToForm} className="bg-emerald-600 text-white w-10 h-10 rounded hover:bg-emerald-700 flex items-center justify-center"><Plus size={20} /></button></div>
                <ul className="space-y-2">
                    {formData.tasks.map((t, i) => (
                        <li key={i} className="flex justify-between text-sm bg-slate-50 p-2 rounded">
                            <span>{t.text} <span className="text-slate-400 text-xs">({t.deadline})</span></span>
                            <button onClick={() => removeTaskFromForm(i)} className="text-slate-300 hover:text-red-500"><Trash2 size={16}/></button>
                        </li>
                    ))}
                </ul>
              </div>
            </div>
            <div className="p-4 border-t bg-slate-50 flex justify-end gap-2">
                <button onClick={() => setShowModal(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-200 rounded">取消</button>
                <button onClick={handleSubmit} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded font-bold">{isEditing ? "儲存修改" : "建立專案"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 2. 前台 (StaffDashboard)
// ==========================================
function StaffDashboard() {
  const [projects, setProjects] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const todayStr = new Date().toISOString().split('T')[0];
  const [newProject, setNewProject] = useState({ name: '', owner: '', startDate: '', endDate: '', tasks: [] });
  const [newTaskInput, setNewTaskInput] = useState({ text: '', deadline: '' });
  const navigate = useNavigate();

  useEffect(() => {
    fetchProjects();
    const channel = supabase.channel('staff_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => { fetchProjects(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchProjects = async () => {
    const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: true });
    if (!error && data) setProjects(data.map(row => ({ ...row.data, db_id: row.id })));
  };

  const saveToCloud = async (projectData, dbId = null) => {
    if (dbId) await supabase.from('projects').update({ data: projectData }).eq('id', dbId);
    else await supabase.from('projects').insert([{ data: projectData }]);
  };

  const calculateProgress = (tasks) => (!tasks || tasks.length === 0) ? 0 : Math.round((tasks.filter(t => t.completed).length / tasks.length) * 100);
  const stats = useMemo(() => {
    let completedCount = 0; let pendingCount = 0;
    projects.forEach(p => { if (calculateProgress(p.tasks) === 100) completedCount++; else pendingCount++; });
    return { completedCount, pendingCount, total: projects.length };
  }, [projects]);
  const openGoogleCalendar = (taskName, deadline) => {
    const title = encodeURIComponent(`[園務] ${taskName}`);
    window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}`, '_blank');
  };

  const handleAddTaskToNewProject = () => {
    if (!newTaskInput.text || !newTaskInput.deadline) return;
    setNewProject({ ...newProject, tasks: [...newProject.tasks, { id: Date.now(), text: newTaskInput.text, deadline: newTaskInput.deadline, completed: false }] });
    setNewTaskInput({ text: '', deadline: '' });
  };
  const handleSubmitProject = async () => {
    if (!newProject.name || !newProject.owner || newProject.tasks.length === 0) { alert("請填寫完整"); return; }
    const projectPayload = { ...newProject, id: Date.now() };
    await saveToCloud(projectPayload);
    setNewProject({ name: '', owner: '', startDate: '', endDate: '', tasks: [] });
    setShowAddModal(false);
    alert("已提交至雲端！");
  };
  const handleExplanationChange = async (projectId, taskId, value) => {
    const target = projects.find(p => p.id === projectId);
    if (!target) return;
    const updatedP = { ...target, tasks: target.tasks.map(t => t.id === taskId ? { ...t, explanation: value } : t) };
    const { db_id, ...cleanData } = updatedP;
    await saveToCloud(cleanData, db_id);
  };

  return (
    <div className="min-h-screen bg-orange-50/30 text-slate-800 font-sans pb-20">
      {/* 前台表頭 */}
      <div className="w-full bg-white border-b border-orange-100 sticky top-0 z-20 shadow-sm">
        <div className="w-full px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-orange-500 text-white p-2 rounded-xl rotate-3 shadow-sm"><Sparkles size={20} /></div>
            <div><h1 className="text-lg font-bold text-slate-800 tracking-wide">園務小幫手</h1><p className="text-xs text-orange-400 font-medium">Happy Team ❤️</p></div>
          </div>
          <div className="flex items-center gap-3">
             <button onClick={() => navigate('/admin')} className="p-2 text-slate-400 hover:text-emerald-600 transition-colors bg-slate-50 rounded-full hover:bg-emerald-50 border border-transparent hover:border-emerald-200" title="前往園務後台"><ShieldCheck size={20} /></button>
             <div className="w-px h-6 bg-slate-200 mx-1"></div>
             <button onClick={fetchProjects} className="p-2 text-slate-400 hover:text-orange-500 transition-colors"><RefreshCw size={18} /></button>
             <button onClick={() => setShowAddModal(true)} className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 shadow-orange-200 shadow-md transition-transform active:scale-95"><Plus size={16} /> 新增任務</button>
          </div>
        </div>
      </div>
      <div className="w-full px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 animate-fade-in">
          <div className="bg-white p-5 rounded-2xl border-2 border-blue-100 shadow-sm flex items-center justify-between relative overflow-hidden group hover:border-blue-300 transition-colors"><div><p className="text-blue-500 font-bold text-sm flex items-center gap-1 mb-2"><Clock size={18} className="animate-pulse"/> 加油加油！</p><div className="text-4xl font-black text-slate-700 tracking-tight">{stats.pendingCount} <span className="text-sm font-medium text-slate-400 ml-1">個挑戰</span></div></div><div className="bg-blue-100 p-3 rounded-2xl text-blue-500 relative z-10 rotate-3"><Zap size={24} fill="currentColor" /></div></div>
          <div className="bg-white p-5 rounded-2xl border-2 border-emerald-100 shadow-sm flex items-center justify-between relative overflow-hidden group hover:border-emerald-300 transition-colors"><div><p className="text-emerald-500 font-bold text-sm flex items-center gap-1 mb-2"><Trophy size={18} className="animate-bounce"/> 太棒了！</p><div className="text-4xl font-black text-slate-700 tracking-tight">{stats.completedCount} <span className="text-sm font-medium text-slate-400 ml-1">個成就</span></div></div><div className="bg-emerald-100 p-3 rounded-2xl text-emerald-500 relative z-10 -rotate-3"><PartyPopper size={24} /></div></div>
          <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-5 rounded-2xl shadow-lg shadow-indigo-200 flex items-center justify-between text-white relative overflow-hidden transform hover:-translate-y-1 transition-transform"><div><p className="text-indigo-100 font-bold text-sm flex items-center gap-1 mb-2"><PieChart size={18}/> 團隊火力</p><div className="text-4xl font-black tracking-tight">{stats.total === 0 ? 0 : Math.round((stats.completedCount / stats.total) * 100)}<span className="text-lg font-medium text-indigo-200 ml-1">%</span></div></div><div className="bg-white/20 backdrop-blur-sm p-3 rounded-2xl text-white relative z-10"><Sparkles size={24} fill="currentColor" /></div></div>
        </div>
        
        {/* 前台列表 - 也加入響應式 grid (手機單排，平板雙排，電腦三排) */}
        <div className="mb-6 flex justify-between items-end border-b-2 border-dashed border-slate-200 pb-2"><h2 className="text-lg font-bold text-slate-700 flex items-center gap-2"><FileText className="text-orange-500" size={24}/> 大家的任務列表</h2></div>
        {projects.length === 0 && <div className="text-center py-16 bg-white rounded-3xl border-2 border-dashed border-slate-200"><div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300"><Sparkles size={36} /></div><p className="text-slate-500 font-medium text-lg">目前靜悄悄的...</p><p className="text-sm text-slate-400 mt-2">點擊右上角「新增任務」來啟動活力吧！</p></div>}
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => {
            const progress = calculateProgress(project.tasks);
            const isCompleted = progress === 100;
            return (
            <div key={project.id} className={`flex flex-col bg-white rounded-2xl shadow-sm border-2 overflow-hidden transition-all hover:shadow-md h-full ${isCompleted ? 'border-emerald-100 opacity-90' : 'border-slate-100 hover:border-orange-200'}`}>
              <div className="p-5 border-b border-slate-50 bg-slate-50/50 flex justify-between items-start gap-4">
                <div className="flex-1">
                    <h3 className="font-bold text-slate-800 text-lg flex flex-wrap items-center gap-2">
                        {project.isRecurring && <span className="bg-purple-100 text-purple-600 text-[10px] px-2 py-0.5 rounded-lg border border-purple-200 flex items-center gap-1 font-bold"><Repeat size={10}/></span>}
                        {project.name}
                        {isCompleted && <span className="bg-emerald-100 text-emerald-600 text-xs px-2 py-0.5 rounded-full border border-emerald-200 font-bold flex items-center gap-1"><CheckCircle2 size={12}/></span>}
                    </h3>
                    <div className="flex flex-col gap-1 mt-2 text-sm text-slate-500">
                        <span className="bg-white border border-slate-200 px-3 py-1 rounded-full text-xs font-bold text-slate-600 w-fit flex items-center gap-1"><UserCog size={12}/> {project.owner}</span>
                        <span className="text-xs font-mono bg-slate-100 px-2 py-1 rounded w-fit">{project.startDate} ~ {project.endDate}</span>
                    </div>
                </div>
                <div className="w-16 text-right">
                    <div className="text-xs font-bold mb-1 text-slate-400">{progress}%</div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden"><div className={`h-full transition-all duration-700 ease-out ${isCompleted ? 'bg-emerald-400' : 'bg-gradient-to-r from-blue-400 to-indigo-400'}`} style={{ width: `${progress}%` }}></div></div>
                </div>
              </div>
              <div className="flex-1 divide-y divide-slate-50 overflow-y-auto max-h-60">
                {project.tasks.map(task => {
                  const isOverdue = !task.completed && task.deadline < todayStr;
                  return (
                  <div key={task.id} className="p-4 hover:bg-orange-50/30 transition-colors group">
                      <div className="flex items-center justify-between">
                          <div className="flex items-start gap-3">
                              <div className={`mt-1 flex-shrink-0 transition-colors ${task.completed ? 'text-emerald-500' : 'text-slate-200'}`}>{task.completed ? <CheckCircle2 size={22} fill="currentColor" className="text-emerald-100" /> : <div className="w-5 h-5 rounded-full border-2 border-slate-300 group-hover:border-orange-300" />}</div>
                              <div>
                                  <p className={`text-sm font-medium ${task.completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{task.text}</p>
                                  <p className={`text-xs mt-0.5 font-mono flex items-center gap-1 ${isOverdue ? 'text-red-500 font-bold' : 'text-slate-400'}`}><Clock size={10}/> {task.deadline} {isOverdue && <span className="bg-red-100 text-red-600 px-1 rounded text-[10px]">逾期</span>}</p>
                              </div>
                          </div>
                          <button onClick={() => openGoogleCalendar(task.text, task.deadline)} className="text-slate-300 hover:text-orange-500 p-2 rounded-xl hover:bg-orange-100 transition-all opacity-0 group-hover:opacity-100" title="記在 Google 日曆"><CalendarPlus size={20} /></button>
                      </div>
                      {isOverdue && (<div className="mt-3 ml-8 bg-red-50 p-3 rounded-xl border border-red-100 animate-fade-in relative"><div className="absolute -top-1.5 left-4 w-3 h-3 bg-red-50 border-t border-l border-red-100 transform rotate-45"></div><label className="text-xs font-bold text-red-500 mb-1 flex items-center gap-1"><AlertTriangle size={12}/> 逾期原因：</label><input type="text" className="w-full text-sm p-2 border border-red-200 rounded-lg focus:outline-none focus:border-red-400 bg-white" placeholder="例如：廠商延遲..." value={task.explanation || ''} onChange={(e) => handleExplanationChange(project.id, task.id, e.target.value)}/></div>)}
                  </div>
                )})}
              </div>
            </div>
          )})}
        </div>
      </div>
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-0 md:p-4 animate-fade-in">
          <div className="bg-white w-full max-w-2xl md:rounded-3xl rounded-t-3xl shadow-2xl max-h-[90vh] overflow-y-auto flex flex-col border-4 border-white">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-orange-50/50 sticky top-0 backdrop-blur-md z-10"><h3 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Sparkles className="text-orange-500"/> 建立新任務</h3><button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 bg-white p-2 rounded-full hover:bg-slate-100 transition-colors">✕</button></div>
            <div className="p-8 space-y-6 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><div className="space-y-2"><label className="text-xs font-bold text-slate-400 uppercase tracking-wider">專案名稱</label><input type="text" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-orange-400 focus:ring-0 outline-none transition-all font-medium" placeholder="例如: 畢業典禮 🎓" value={newProject.name} onChange={e => setNewProject({...newProject, name: e.target.value})} /></div><div className="space-y-2"><label className="text-xs font-bold text-slate-400 uppercase tracking-wider">誰負責呢？</label><input type="text" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-orange-400 focus:ring-0 outline-none transition-all font-medium" placeholder="請填寫大名" value={newProject.owner} onChange={e => setNewProject({...newProject, owner: e.target.value})} /></div><div className="space-y-2"><label className="text-xs font-bold text-slate-400 uppercase tracking-wider">開始衝刺</label><input type="date" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl outline-none" value={newProject.startDate} onChange={e => setNewProject({...newProject, startDate: e.target.value})} /></div><div className="space-y-2"><label className="text-xs font-bold text-slate-400 uppercase tracking-wider">預計完成</label><input type="date" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl outline-none" value={newProject.endDate} onChange={e => setNewProject({...newProject, endDate: e.target.value})} /></div></div>
              <div className="border-t-2 border-dashed border-slate-100 pt-6"><label className="text-sm font-bold text-slate-700 mb-4 block flex items-center gap-2"><FileText size={16} className="text-orange-500"/> 設定任務清單</label><div className="flex gap-2 mb-4"><input type="text" placeholder="要做什麼呢..." className="flex-1 px-4 py-3 border-2 border-slate-100 rounded-xl focus:border-orange-400 outline-none" value={newTaskInput.text} onChange={e => setNewTaskInput({...newTaskInput, text: e.target.value})} /><input type="date" className="w-36 px-4 py-3 border-2 border-slate-100 rounded-xl outline-none text-sm" value={newTaskInput.deadline} onChange={e => setNewTaskInput({...newTaskInput, deadline: e.target.value})} /><button onClick={handleAddTaskToNewProject} className="bg-slate-800 text-white w-12 h-12 rounded-xl hover:bg-slate-900 flex items-center justify-center flex-shrink-0 active:scale-95 transition-transform"><Plus size={24} /></button></div><ul className="space-y-3">{newProject.tasks.map((t, idx) => (<li key={idx} className="flex justify-between items-center bg-slate-50 p-3 rounded-xl text-sm border border-slate-100 group hover:border-orange-200 transition-colors"><span className="font-bold text-slate-600 flex items-center gap-2"><span className="bg-white text-slate-400 w-6 h-6 rounded-full flex items-center justify-center text-xs border border-slate-200">{idx+1}</span>{t.text}</span><div className="flex items-center gap-3"><span className="text-slate-400 text-xs bg-white px-2 py-1 rounded border border-slate-100">{t.deadline}</span><button onClick={() => setNewProject({...newProject, tasks: newProject.tasks.filter((_, i) => i !== idx)})} className="text-slate-300 hover:text-red-500 bg-white p-1.5 rounded-lg hover:bg-red-50 transition-colors"><Trash2 size={16} /></button></div></li>))}{newProject.tasks.length === 0 && <li className="text-center text-slate-400 text-sm py-4 italic">還沒有任務喔，快加幾條吧！</li>}</ul></div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-white flex justify-end gap-3 sticky bottom-0 rounded-b-3xl"><button onClick={() => setShowAddModal(false)} className="px-6 py-3 rounded-xl text-slate-500 font-bold hover:bg-slate-50 transition-colors">再想想</button><button onClick={handleSubmitProject} className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-orange-200 flex items-center gap-2 transform active:scale-95 transition-all">沒問題，送出！ <ArrowRight size={20} /></button></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<StaffDashboard />} />
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </Router>
  );
}