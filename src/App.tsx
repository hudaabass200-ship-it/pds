/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, FileText, CheckCircle2, Loader2, Copy, File, AlertCircle, Settings, Trash2, X, History } from 'lucide-react';
import { extractTextFromPdf } from './lib/pdfUtils';
import { summarizeText, SummaryOptions } from './lib/geminiUtils';
import Markdown from 'react-markdown';

export interface HistoryRecord {
  id: string;
  date: string;
  title: string;
  summary: string;
  options: SummaryOptions;
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [inputType, setInputType] = useState<'file' | 'text'>('file');
  const [pastedText, setPastedText] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [isSummarizing, setIsSummarizing] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  
  const [options, setOptions] = useState<SummaryOptions>({
    length: 'brief',
    language: 'arabic',
    focusArea: ''
  });

  React.useEffect(() => {
    const saved = localStorage.getItem('scisumm_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load history', e);
      }
    }
  }, []);

  const saveToHistory = (newSummary: string, currentOptions: SummaryOptions) => {
    const newRecord: HistoryRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      title: inputType === 'file' ? (file?.name || 'Document') : (pastedText.slice(0, 30) + (pastedText.length > 30 ? '...' : '') || 'Text Input'),
      summary: newSummary,
      options: { ...currentOptions }
    };
    const updated = [newRecord, ...history];
    setHistory(updated);
    localStorage.setItem('scisumm_history', JSON.stringify(updated));
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setError(null);
    if (acceptedFiles.length === 0) return;
    
    const selectedFile = acceptedFiles[0];
    setFile(selectedFile);
    setSummary('');
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'text/plain': ['.txt']
    },
    maxFiles: 1
  });

  const handleSummarize = async () => {
    if (inputType === 'file' && !file) return;
    if (inputType === 'text' && !pastedText.trim()) return;
    
    setIsExtracting(true);
    setSummary('');
    setError(null);
    
    try {
      let text = '';
      if (inputType === 'file' && file) {
        if (file.type === 'application/pdf') {
          text = await extractTextFromPdf(file);
        } else if (file.type === 'text/plain') {
          text = await file.text();
        } else {
          throw new Error('Unsupported file type');
        }
      } else if (inputType === 'text') {
        text = pastedText;
      }

      setIsExtracting(false);
      setIsSummarizing(true);
      
      const summaryPlaceholderRef = { current: '' };

      const finalSummary = await summarizeText(text, options, (chunkText) => {
        setSummary(chunkText);
      });
      
      saveToHistory(finalSummary, options);
      
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred during processing.');
    } finally {
      setIsExtracting(false);
      setIsSummarizing(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(summary);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = summary;
        textArea.style.top = "0";
        textArea.style.left = "0";
        textArea.style.position = "fixed";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
      alert(options.language === 'arabic' ? 'فشل نسخ النص.' : 'Failed to copy text.');
    }
  };

  const handleNotImplemented = () => {
    alert(options.language === 'arabic' ? 'قريباً! هذه الميزة قيد التطوير.' : 'Coming soon! This feature is under development.');
  };

  return (
    <div className="h-screen bg-[#F4F2EE] text-[#1A1A1A] font-sans flex flex-col overflow-hidden" dir={options.language === 'arabic' ? 'rtl' : 'ltr'}>
      {/* Header Navigation */}
      <header className="w-full h-16 shrink-0 border-b border-black flex items-center justify-between px-6 md:px-10 bg-white z-10">
        <div className="flex items-center gap-8">
          <span className="text-2xl font-bold tracking-tighter">SciSumm.</span>
          <nav className="hidden md:flex gap-6 text-sm font-medium opacity-70">
            <span onClick={() => setShowHistory(true)} className="cursor-pointer hover:opacity-100 flex items-center gap-1"><History size={16} /> {options.language === 'arabic' ? 'الأبحاث المؤرشفة' : 'Archived Papers'}</span>
            <span onClick={handleNotImplemented} className="cursor-pointer hover:opacity-100">{options.language === 'arabic' ? 'تنسيقات العروض' : 'Presentations'}</span>
            <span onClick={handleNotImplemented} className="cursor-pointer hover:opacity-100">{options.language === 'arabic' ? 'الإعدادات العلمية' : 'Settings'}</span>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <div onClick={handleNotImplemented} className="w-8 h-8 rounded-full bg-black flex items-center justify-center text-white text-xs font-bold cursor-pointer hover:bg-gray-800 transition-colors">DR</div>
        </div>
      </header>

      <main className="flex-grow flex flex-col md:flex-row h-full overflow-hidden relative">
        {/* Left Column (or Right depending on RTL): Input & Controls */}
        <aside className="w-full md:w-[350px] shrink-0 border-b md:border-b-0 md:border-inline-end border-black p-6 md:p-8 bg-[#F9F8F6] flex flex-col overflow-y-auto z-10">
          <div className="flex-grow">
            <div className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-bold">
              {options.language === 'arabic' ? 'نظام المعالجة الذكي' : 'Intelligent Processing'}
            </div>
            <h1 className="text-3xl font-bold mb-8 leading-tight">
              {options.language === 'arabic' ? 'تحويل الورقة العلمية إلى عرض تقديمي' : 'Paper to Presentation Analysis'}
            </h1>
            
            <div className="mb-8">
              <label className="block text-xs font-bold mb-2 uppercase opacity-60">
                 {options.language === 'arabic' ? 'طريقة الإدخال' : 'Input Method'}
              </label>
              <div className="flex border border-black rounded-sm overflow-hidden text-sm mb-4">
                <button
                  onClick={() => setInputType('file')}
                  className={`flex-1 py-2 font-bold transition-colors ${
                    inputType === 'file' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-50'
                  }`}
                >
                  {options.language === 'arabic' ? 'تحميل ملف' : 'Upload File'}
                </button>
                <button
                  onClick={() => setInputType('text')}
                  className={`flex-1 py-2 font-bold border-inline-start border-black transition-colors ${
                    inputType === 'text' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-50'
                  }`}
                >
                  {options.language === 'arabic' ? 'إدخال نص' : 'Paste Text'}
                </button>
              </div>

              {inputType === 'file' ? (
                <div 
                  {...getRootProps()} 
                  className={`border border-dashed border-[#A0A0A0] bg-white p-6 text-center rounded-sm cursor-pointer hover:bg-gray-50 transition-colors ${
                    isDragActive ? 'bg-gray-100' : ''
                  }`}
                >
                  <input {...getInputProps()} />
                  
                  {file ? (
                    <div className="flex flex-col items-center gap-2">
                      <CheckCircle2 size={24} className="text-black" />
                      <p className="font-medium text-sm">{file.name}</p>
                      <p className="text-[10px] opacity-50 mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-[#1A1A1A] opacity-70">
                      <UploadCloud size={24} strokeWidth={1.5} className="mb-2" />
                      <p className="text-sm font-medium">
                        {options.language === 'arabic' ? 'اضغط هنا أو اسحب الملف (PDF, TXT)' : 'Click or drop file here (PDF, TXT)'}
                      </p>
                      <p className="text-[10px] opacity-50 mt-1">Maximum 25 MB</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative">
                  <textarea
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder={options.language === 'arabic' ? 'انسخ والصق النص المراد تلخيصه هنا...' : 'Paste the text you want to summarize here...'}
                    className="w-full h-32 p-4 border border-[#A0A0A0] bg-white rounded-sm resize-none focus:outline-none focus:border-black text-sm text-gray-800 placeholder-opacity-50"
                    dir={options.language === 'arabic' ? 'rtl' : 'ltr'}
                  />
                  {pastedText && (
                    <button
                      onClick={() => setPastedText('')}
                      className={`absolute bottom-3 ${options.language === 'arabic' ? 'left-3' : 'right-3'} p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-black transition-colors rounded-sm flex items-center justify-center`}
                      title={options.language === 'arabic' ? 'مسح النص' : 'Clear text'}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              )}
              
              {error && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 text-red-700 text-xs flex gap-2 items-start rounded-sm">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="mb-6">
              <label className="block text-xs font-bold mb-3 uppercase opacity-60">
                 {options.language === 'arabic' ? 'نمط التلخيص' : 'Summary Detail'}
              </label>
              <div className="flex border border-black rounded-sm overflow-hidden text-sm">
                <button
                  onClick={() => setOptions({ ...options, length: 'detailed' })}
                  className={`flex-1 py-2 font-bold transition-colors ${
                    options.length === 'detailed' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-50'
                  }`}
                >
                  {options.language === 'arabic' ? 'تلخيص مفصل' : 'Detailed'}
                </button>
                <button
                  onClick={() => setOptions({ ...options, length: 'brief' })}
                  className={`flex-1 py-2 font-bold border-inline-start border-black transition-colors ${
                    options.length === 'brief' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-50'
                  }`}
                >
                  {options.language === 'arabic' ? 'تلخيص مختصر' : 'Brief'}
                </button>
              </div>
              <p className="text-[11px] mt-3 leading-relaxed opacity-70 italic">
                {options.language === 'arabic' ? '* التلخيص المفصل يستخرج المنهجية، النتائج، والتوصيات بدقة عالية.' : '* Detailed summary extracts methodology, results, and recommendations with high accuracy.'}
              </p>
            </div>

            <div className="mb-6">
              <label className="block text-xs font-bold mb-3 uppercase opacity-60">
                 {options.language === 'arabic' ? 'لغة المخرجات' : 'Output Language'}
              </label>
              <div className="flex border border-black rounded-sm overflow-hidden text-sm">
                <button
                  onClick={() => setOptions({ ...options, language: 'arabic' })}
                  className={`flex-1 py-2 font-bold transition-colors ${
                    options.language === 'arabic' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-50'
                  }`}
                >
                  عربي
                </button>
                <button
                  onClick={() => setOptions({ ...options, language: 'english' })}
                  className={`flex-1 py-2 font-bold border-inline-start border-black transition-colors ${
                    options.language === 'english' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-50'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <div className="mb-6 border-t border-gray-200 pt-6">
              <label className="block text-xs font-bold mb-3 uppercase opacity-60">
                 {options.language === 'arabic' ? 'التركيز على عنصر معين (اختياري)' : 'Focus Area (Optional)'}
              </label>
              <input
                type="text"
                value={options.focusArea || ''}
                onChange={(e) => setOptions({ ...options, focusArea: e.target.value })}
                placeholder={options.language === 'arabic' ? 'مثال: المنهجية، النتائج، جزء محدد...' : 'e.g., Methodology, Results, specific topic...'}
                className="w-full p-3 border border-[#A0A0A0] bg-white rounded-sm focus:outline-none focus:border-black text-sm text-gray-800 placeholder-opacity-50"
                dir={options.language === 'arabic' ? 'rtl' : 'ltr'}
              />
            </div>
          </div>

          <div className="mt-8">
            <button
              onClick={handleSummarize}
              disabled={(inputType === 'file' ? !file : !pastedText.trim()) || isExtracting || isSummarizing}
              className="w-full bg-black text-white py-4 font-bold flex items-center justify-center gap-2 hover:bg-opacity-90 transition-all disabled:bg-opacity-50 disabled:cursor-not-allowed rounded-sm"
            >
              {isExtracting ? (
                <><Loader2 size={16} className="animate-spin" /> {options.language === 'arabic' ? 'جاري استخراج النص...' : 'Extracting Text...'}</>
              ) : isSummarizing ? (
                <><Loader2 size={16} className="animate-spin" /> {options.language === 'arabic' ? 'جاري التلخيص...' : 'Summarizing...'}</>
              ) : (
                <>
                  <span>{options.language === 'arabic' ? 'بدء التحليل العلمي' : 'Start Scientific Analysis'}</span>
                  <FileText size={16} />
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Right Column: Results & Preview */}
        <section className="flex-grow p-6 md:p-12 overflow-y-auto flex flex-col relative bg-[#F4F2EE]">
          {summary ? (
             <>
               <div className="flex justify-between items-end mb-8 z-10 relative">
                 <div>
                   <h2 className="text-sm font-bold border-b-2 border-black inline-block mb-1 pb-1">
                     {options.language === 'arabic' ? 'معاينة هيكل العرض التقديمي' : 'Presentation Structure Preview'}
                   </h2>
                 </div>
                 <div className="flex gap-2">
                   <button onClick={copyToClipboard} className="px-4 py-2 bg-white border border-black text-xs font-bold flex items-center gap-2 hover:bg-gray-50 transition-colors">
                     {isCopied ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Copy size={14} />}
                     {isCopied 
                       ? (options.language === 'arabic' ? 'تم النسخ!' : 'Copied!')
                       : (options.language === 'arabic' ? 'نسخ النص' : 'Copy Text')}
                   </button>
                 </div>
               </div>

               {/* Result Card Area */}
               <div className="flex-grow flex items-stretch md:items-center justify-center p-0 md:p-6 relative z-10 w-full max-w-4xl mx-auto">
                 <div className="bg-white w-full shadow-[0_10px_30px_rgba(0,0,0,0.1)] border border-[#E0E0E0] md:min-h-[500px] flex flex-col relative z-20">
                   <div className="flex-grow p-8 md:p-12 prose prose-slate max-w-none prose-headings:text-black prose-headings:font-bold prose-headings:border-inline-start-4 prose-headings:border-black prose-headings:ps-4 prose-p:font-light prose-p:text-gray-800 prose-ul:text-gray-800 prose-li:marker:text-black">
                     <Markdown>{summary}</Markdown>
                   </div>
                   <div className="mt-auto flex justify-between items-center border-t border-gray-100 p-6 md:px-12 md:py-6 opacity-50 bg-[#FCFCFC]">
                     <span className="text-[10px] uppercase tracking-widest truncate max-w-[200px]">{file?.name}</span>
                     <span className="text-[10px] uppercase tracking-widest">{options.language === 'arabic' ? 'الذكاء الاصطناعي للبحث العلمي' : 'Scientific AI Engine'}</span>
                   </div>
                 </div>
                 
                 {/* Decorative stacked cards behind (Desktop only) */}
                 <div className="hidden md:block absolute w-full h-[calc(100%-3rem)] max-w-4xl bg-white opacity-40 -z-10 translate-x-4 translate-y-4 border border-gray-300 rounded-sm"></div>
                 <div className="hidden md:block absolute w-full h-[calc(100%-3rem)] max-w-4xl bg-white opacity-20 -z-20 translate-x-8 translate-y-8 border border-gray-300 rounded-sm"></div>
               </div>
               
               <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 opacity-80 border-t border-black pt-6">
                  <div className="md:border-inline-end border-black md:pe-4">
                    <h4 className="text-xs font-bold uppercase mb-2">
                       {options.language === 'arabic' ? 'جودة الاستخراج' : 'Extraction Quality'}
                    </h4>
                    <div className="w-full bg-gray-200 h-1 mt-2">
                      <div className="bg-black h-full w-[95%]"></div>
                    </div>
                    <p className="text-[10px] mt-2 opacity-70">
                       {options.language === 'arabic' ? 'دقة متوقعة: 95%' : 'Expected Accuracy: 95%'}
                    </p>
                  </div>
                  <div className="md:border-inline-end border-black md:pe-4">
                     <h4 className="text-xs font-bold uppercase mb-2">
                       {options.language === 'arabic' ? 'الأنماط' : 'Formats'}
                     </h4>
                     <p className="text-[10px] opacity-70">
                       {options.language === 'arabic' ? 'تمت صياغتها لتكون متوافقة مع العروض التقديمية.' : 'Formatted specifically for presentation compatibility.'}
                     </p>
                  </div>
               </div>
             </>
          ) : (
             <div className="flex-grow flex items-center justify-center text-center opacity-30 flex-col">
               <div className="w-16 h-16 border border-black flex items-center justify-center mb-6 rounded-sm">
                  <File size={32} strokeWidth={1} />
               </div>
               <p className="text-xl font-light">
                 {options.language === 'arabic' ? 'ستظهر المعاينة هنا بعد التحليل' : 'Preview will appear here after analysis'}
               </p>
             </div>
          )}
        </section>
      </main>

      <footer className="w-full shrink-0 h-8 bg-black text-white flex items-center px-6 md:px-10 text-[9px] uppercase tracking-widest z-10 justify-between">
        <span>SciSumm © 2024</span>
        <span className="hidden md:inline">{options.language === 'arabic' ? 'وضع القراءة الأكاديمية نشط' : 'Academic Reading Mode Active'}</span>
        <span>Secured</span>
      </footer>

      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-3xl h-[80vh] flex flex-col shadow-2xl overflow-hidden rounded-sm border border-black">
            <div className="flex items-center justify-between p-6 border-b border-black shrink-0">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <History size={20} />
                {options.language === 'arabic' ? 'الأبحاث المؤرشفة' : 'Archived Papers'}
              </h2>
              <button 
                onClick={() => setShowHistory(false)}
                className="p-2 hover:bg-gray-100 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="flex-grow overflow-y-auto p-6 bg-[#F9F8F6]">
              {history.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center opacity-40 flex-col">
                  <History size={48} strokeWidth={1} className="mb-4" />
                  <p className="text-lg">{options.language === 'arabic' ? 'لا يوجد أبحاث مؤرشفة' : 'No archived papers found'}</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {history.map((record) => (
                    <div 
                      key={record.id} 
                      className="bg-white border border-black hover:bg-gray-50 transition-colors cursor-pointer p-5 flex flex-col"
                      onClick={() => {
                        setSummary(record.summary);
                        setOptions(record.options);
                        setInputType('text'); // Ensure it doesn't complain about file on next click
                        setFile(null);
                        setPastedText(record.title); // just to show something
                        setShowHistory(false);
                      }}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-bold text-sm truncate pr-2 max-w-[80%]" title={record.title}>{record.title}</h3>
                        <span className="text-[10px] bg-gray-100 px-2 py-1 rounded-sm shrink-0">
                          {new Date(record.date).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-3 leading-relaxed opacity-70 mb-4 flex-grow">
                        {record.summary.replace(/[#*`_]/g, '')}
                      </p>
                      
                      <div className="flex gap-2 text-[10px] mt-auto border-t border-gray-100 pt-3">
                        <span className="px-2 py-0.5 bg-gray-100 uppercase tracking-wider">{record.options.language === 'arabic' ? 'عربي' : 'EN'}</span>
                        <span className="px-2 py-0.5 bg-gray-100 uppercase tracking-wider">{record.options.length}</span>
                        {record.options.focusArea && (
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 capitalize truncate max-w-[100px]" title={record.options.focusArea}>
                            Focus: {record.options.focusArea}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

