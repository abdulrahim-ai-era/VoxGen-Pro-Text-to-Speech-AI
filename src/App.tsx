import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  Download, 
  RefreshCw, 
  Sparkles, 
  BookOpen, 
  Megaphone, 
  Trash2, 
  AlertCircle, 
  CheckCircle2,
  FileAudio,
  User,
  History,
  Clock,
  AudioLines,
  Settings2,
  Sliders,
  Check,
  ChevronRight,
  Info
} from "lucide-react";

// Voice profiles
interface VoiceProfile {
  id: string;
  name: string;
  gender: "female" | "male";
  description: string;
  badge: string;
  example: string;
}

const VOICES: VoiceProfile[] = [
  {
    id: "Kore",
    name: "Kore",
    gender: "female",
    description: "Clear, professional, and articulate. Perfect for presentations, training, and voiceovers.",
    badge: "Professional & Sharp",
    example: "Welcome to the future of high-fidelity voice synthesis."
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    gender: "female",
    description: "Calm, soft, and soothing. Excellent for meditation, warm narratives, and audiobooks.",
    badge: "Warm & Gentle",
    example: "Deep in the quiet forest, the autumn leaves began to sing."
  },
  {
    id: "Puck",
    name: "Puck",
    gender: "male",
    description: "Energetic, bright, and friendly. Great for social content, tutorials, and marketing.",
    badge: "Energetic & Friendly",
    example: "Hey there! Let's get started on compiling your new audio project!"
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    gender: "male",
    description: "Deep, commanding, and authoritative. Best for announcements, presentations, and bold intros.",
    badge: "Bold & Cinematic",
    example: "Attention: This is an important broadcast of the command network."
  },
  {
    id: "Charon",
    name: "Charon",
    gender: "male",
    description: "Rustic, vintage, and wise. Ideal for storytelling, historical contexts, and deep reading.",
    badge: "Vintage & Narrative",
    example: "In the elder days, we lived under a different sky, guiding our lives by the stars."
  }
];

// Quick Presets
interface Preset {
  id: string;
  label: string;
  icon: typeof Sparkles;
  text: string;
}

const PRESETS: Preset[] = [
  {
    id: "greeting",
    label: "Warm Greeting",
    icon: Sparkles,
    text: "Hello! Welcome to our advanced voice synthesis studio. I can convert any script you write here into incredibly realistic spoken speech. Select from our custom voice profiles, adjust settings, and download your export instantly."
  },
  {
    id: "announcement",
    label: "Announcement",
    icon: Megaphone,
    text: "Attention all personnel: the system migration is now entering the final verification phase. Please ensure all active work has been saved securely to the core network database before the daily restart."
  },
  {
    id: "narrative",
    label: "Narrative Voice",
    icon: BookOpen,
    text: "For generations, the old beacon on the cliff remained dark. But on that quiet midsummer night, as a strange mist rolled off the sea, the copper gears began to turn once more, casting a deep indigo glow across the bay."
  }
];

interface ExportedAudio {
  id: string;
  text: string;
  voice: string;
  gender: string;
  format: "mp3" | "wav";
  timestamp: string;
  duration: string;
  url: string;
  charCount: number;
}

const getApiUrl = (path: string): string => {
  const customUrl = (import.meta as any).env?.VITE_API_URL;
  if (customUrl) {
    const cleanBase = customUrl.endsWith("/") ? customUrl.slice(0, -1) : customUrl;
    return `${cleanBase}${path}`;
  }
  return path;
};

export default function App() {
  const [text, setText] = useState<string>(PRESETS[0].text);
  const [gender, setGender] = useState<"female" | "male">("female");
  const [selectedVoice, setSelectedVoice] = useState<string>("Kore");
  const [format, setFormat] = useState<"mp3" | "wav">("mp3");
  
  // App states
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [recentExports, setRecentExports] = useState<ExportedAudio[]>([]);
  const [activeTab, setActiveTab] = useState<"editor" | "settings">("editor");

  // Audio Player states
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);

  // Load exports history from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("vocalize_exports_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        setRecentExports(parsed);
      }
    } catch (e) {
      console.error("Failed to load history:", e);
    }
  }, []);

  // Save exports history
  const saveExportsToStorage = (updatedList: ExportedAudio[]) => {
    try {
      localStorage.setItem("vocalize_exports_v1", JSON.stringify(updatedList));
      setRecentExports(updatedList);
    } catch (e) {
      console.error("Failed to save history:", e);
    }
  };

  // Synchronize voice selection when gender category switches
  const handleGenderChange = (newGender: "female" | "male") => {
    setGender(newGender);
    if (newGender === "female") {
      setSelectedVoice("Kore");
    } else {
      setSelectedVoice("Puck");
    }
  };

  // Calculate estimated duration based on text length (approx 150 words per minute / 13 chars per second)
  const getEstimatedDuration = () => {
    if (!text) return "0:00";
    const totalSeconds = Math.max(1, Math.round(text.length * 0.065));
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Convert Text to Speech
  const handleSynthesize = async () => {
    if (!text.trim()) {
      setError("Please input your script before generating.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setSuccess(false);

    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }

    try {
      const response = await fetch(getApiUrl("/api/tts"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: text.trim(),
          voice: selectedVoice,
          format,
        }),
      });

      if (!response.ok) {
        const errObj = await response.json().catch(() => ({}));
        throw new Error(errObj.error || "Synthesis request failed. Try shortening the script.");
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error("Received an empty audio stream from the voice server.");
      }

      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }

      const localBlobUrl = URL.createObjectURL(blob);
      setAudioUrl(localBlobUrl);
      setSuccess(true);

      // Create new export history item
      const now = new Date();
      const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const newExport: ExportedAudio = {
        id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 9),
        text: text.length > 60 ? text.substring(0, 57) + "..." : text,
        voice: selectedVoice,
        gender: gender,
        format: format,
        timestamp: timeString,
        duration: getEstimatedDuration(),
        url: localBlobUrl,
        charCount: text.length
      };

      const updatedHistory = [newExport, ...recentExports.slice(0, 9)]; // keep last 10 entries
      saveExportsToStorage(updatedHistory);

      // Auto start audio playback
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play()
            .then(() => setIsPlaying(true))
            .catch((err) => console.log("Audio play blocked by browser sandbox policy:", err));
        }
      }, 150);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred during synthesis.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Replay older audio from history
  const handlePlayFromHistory = (item: ExportedAudio) => {
    // If the URL is already active, just play/pause it
    if (audioUrl === item.url) {
      handlePlayPause();
      return;
    }
    setError(null);
    setSuccess(false);
    setAudioUrl(item.url);
    setSelectedVoice(item.voice);
    setFormat(item.format);
    
    // Find voice details to align gender button
    const vDetail = VOICES.find(v => v.id === item.voice);
    if (vDetail) {
      setGender(vDetail.gender);
    }

    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.play()
          .then(() => setIsPlaying(true))
          .catch(() => {});
      }
    }, 100);
  };

  // Setup actual HTML5 audio binding
  useEffect(() => {
    if (!audioUrl) return;

    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.volume = isMuted ? 0 : volume;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audioRef.current = null;
    };
  }, [audioUrl]);

  // Handle changes to seek position
  const handleSeek = (percentage: number) => {
    if (!audioRef.current || isNaN(duration)) return;
    const targetTime = (percentage / 100) * duration;
    audioRef.current.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  // Toggle audio playback
  const handlePlayPause = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch((e) => console.error("Playback failed:", e));
    }
  };

  // Adjust volume sliders
  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : newVol;
    }
    if (newVol > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  // Toggle audio mute state
  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.volume = nextMuted ? 0 : volume;
    }
  };

  // Helper for rendering elapsed seconds nicely
  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs === Infinity) return "00:00";
    const minutes = Math.floor(secs / 60);
    const seconds = Math.floor(secs % 60);
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
  const filteredVoices = VOICES.filter(v => v.gender === gender);
  const activeVoiceDetail = VOICES.find(v => v.id === selectedVoice) || VOICES[0];

  return (
    <div className="h-screen w-full bg-slate-950 text-slate-200 font-sans flex overflow-hidden">
      
      {/* Sidebar: Project History */}
      <aside className="w-72 bg-slate-900 border-r border-slate-800/80 flex flex-col shrink-0">
        
        {/* Sidebar Header */}
        <div className="p-6 border-b border-slate-800/60">
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-3 h-3 rounded-full bg-indigo-500 shadow-lg shadow-indigo-500/50" />
            <h1 className="font-bold text-xl tracking-tight text-white font-display">
              VoxGen Pro
            </h1>
          </div>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">
            Text-to-Speech Studio
          </p>
        </div>

        {/* Recent Exports list / Dynamic history content */}
        <div className="flex-1 p-4 space-y-3 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between px-2 mb-2">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <History className="h-3 w-3" />
              Recent Exports
            </div>
            {recentExports.length > 0 && (
              <button 
                onClick={() => {
                  saveExportsToStorage([]);
                  setAudioUrl(null);
                }} 
                className="text-[10px] text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
                title="Clear Export History"
              >
                Clear
              </button>
            )}
          </div>

          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {recentExports.length === 0 ? (
                <div className="text-center py-8 px-3 rounded-xl border border-dashed border-slate-800/50 bg-slate-950/20 text-xs text-slate-600">
                  <p>No recent recordings found.</p>
                  <p className="mt-1 text-[10px]">Your generated voices will appear here for quick replay.</p>
                </div>
              ) : (
                recentExports.map((item) => {
                  const isActive = audioUrl === item.url;
                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      onClick={() => handlePlayFromHistory(item)}
                      className={`group p-3 rounded-xl border transition-all cursor-pointer text-left ${
                        isActive
                          ? "bg-indigo-950/40 border-indigo-500/50 ring-1 ring-indigo-500/20"
                          : "bg-slate-800/30 border-slate-800/50 hover:bg-slate-800/60 hover:border-slate-700/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-200 truncate group-hover:text-indigo-300 transition-colors max-w-[130px]">
                          {item.voice} ({item.gender === "female" ? "F" : "M"})
                        </span>
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 uppercase font-mono">
                          {item.format}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400/80 truncate mt-1 leading-normal">
                        "{item.text}"
                      </p>
                      
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/50 text-[10px] text-slate-500 font-mono">
                        <span className="flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          {item.timestamp}
                        </span>
                        <span>{item.duration} sec</span>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* User Account / Dynamic Profile details */}
        <div className="p-6 mt-auto border-t border-slate-800/60 bg-slate-950/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center font-bold text-white shadow-md shadow-indigo-600/10">
              AR
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-white truncate" title="abdulrahimfivee@gmail.com">
                abdulrahimfivee
              </div>
              <div className="text-xs text-slate-500 font-medium uppercase tracking-wider flex items-center gap-1 font-mono">
                <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full" />
                Pro Studio Account
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col p-10 space-y-7 overflow-y-auto relative custom-scrollbar">
        
        {/* Header / Title */}
        <header className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-slate-900 pb-5">
          <div>
            <h2 className="text-3xl font-light text-white font-display">
              Generate <span className="font-semibold text-indigo-400 tracking-tight">Speech</span>
            </h2>
            <p className="text-slate-500 mt-1 text-sm">
              Input your custom script below to render hyper-realistic neural voice overs.
            </p>
          </div>
          
          {/* Quick tab switch (visual only as requested in Design HTML) */}
          <div className="flex gap-1.5 bg-slate-900 p-1.5 rounded-xl border border-slate-800/80">
            <button 
              onClick={() => setActiveTab("editor")}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === "editor" 
                  ? "bg-slate-800 text-white shadow-sm border border-slate-700/50" 
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Editor
            </button>
            <button 
              onClick={() => setActiveTab("settings")}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === "settings" 
                  ? "bg-slate-800 text-white shadow-sm border border-slate-700/50" 
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Voices Info
            </button>
          </div>
        </header>

        {/* Left/Right or Top/Bottom workspace tabs content */}
        <AnimatePresence mode="wait">
          {activeTab === "settings" ? (
            <motion.section
              key="settings-tab"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="bg-slate-900 p-8 rounded-2xl border border-slate-800/80 flex flex-col gap-6"
            >
              <div>
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Sliders className="h-5 w-5 text-indigo-400" />
                  Available Neural Voices Info
                </h3>
                <p className="text-slate-400 text-xs mt-1">
                  Vocalize employs advanced prebuilt text-to-speech models powered by the Gemini 3.1 Neural Pipeline.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {VOICES.map((v) => (
                  <div key={v.id} className="p-4 rounded-xl border border-slate-800 bg-slate-950/40 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-200 text-sm">{v.name}</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                          v.gender === "female" ? "bg-pink-950/50 text-pink-400 border border-pink-900/40" : "bg-sky-950/50 text-sky-400 border border-sky-900/40"
                        }`}>
                          {v.gender.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{v.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-800/40 text-[11px] text-slate-500 italic">
                      " {v.example} "
                    </div>
                  </div>
                ))}
              </div>

              <button 
                onClick={() => setActiveTab("editor")}
                className="self-start text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 cursor-pointer"
              >
                Back to Synthesis Editor <ChevronRight className="h-3 w-3" />
              </button>
            </motion.section>
          ) : (
            <div className="flex flex-col gap-6 flex-1">
              
              {/* Presets and Script Input Section */}
              <div className="flex-1 flex flex-col gap-4 relative min-h-[250px]">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 font-mono">
                    Script Input
                  </label>
                  
                  {/* Presets chips list */}
                  <div className="flex items-center gap-1.5">
                    {PRESETS.map((p) => {
                      const Icon = p.icon;
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            setText(p.text);
                            setError(null);
                          }}
                          className="px-2.5 py-1 text-[11px] text-slate-400 hover:text-white bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 rounded-lg transition-all active:scale-95 cursor-pointer"
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Input Text Area */}
                <div className="relative flex-1 flex flex-col">
                  <textarea
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      if (error) setError(null);
                    }}
                    maxLength={1000}
                    className="flex-1 bg-slate-900 border border-slate-800/80 rounded-2xl p-6 text-base md:text-lg leading-relaxed text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 placeholder:text-slate-700 resize-none"
                    placeholder="Type or paste your text script here (maximum 1000 characters)..."
                  />
                  
                  {/* Words / Character Telemetry indicators */}
                  <div className="absolute bottom-5 right-6 flex items-center gap-3.5 text-xs text-slate-500 font-mono">
                    <button
                      type="button"
                      onClick={() => setText("")}
                      disabled={!text}
                      className="hover:text-red-400 disabled:opacity-30 disabled:hover:text-slate-500 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear
                    </button>
                    <span className="w-px h-3 bg-slate-800" />
                    <span>{text.length} characters</span>
                    <span className="w-px h-3 bg-slate-800" />
                    <span>~{getEstimatedDuration()} minutes read</span>
                  </div>
                </div>
              </div>

              {/* Controls bar: Voice selection & format & action button */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-900 p-6 md:p-8 rounded-2xl border border-slate-800/80">
                
                {/* Voice Selection Panel */}
                <div className="lg:col-span-4 space-y-3">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 font-mono flex items-center justify-between">
                    <span>Voice Gender</span>
                    <span className="text-indigo-400 lowercase font-medium">({selectedVoice})</span>
                  </label>
                  
                  <div className="flex gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800/60">
                    <button 
                      onClick={() => handleGenderChange("female")}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        gender === "female"
                          ? "bg-slate-800 text-indigo-400 border border-slate-700/50"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <User className="h-3.5 w-3.5" />
                      Female
                    </button>
                    <button 
                      onClick={() => handleGenderChange("male")}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        gender === "male"
                          ? "bg-slate-800 text-indigo-400 border border-slate-700/50"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <User className="h-3.5 w-3.5" />
                      Male
                    </button>
                  </div>

                  {/* Profile sub selection dropdown style */}
                  <div className="relative">
                    <select
                      value={selectedVoice}
                      onChange={(e) => {
                        setSelectedVoice(e.target.value);
                        setError(null);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      {filteredVoices.map(v => (
                        <option key={v.id} value={v.id}>
                          {v.name} — {v.badge}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Export format Panel */}
                <div className="lg:col-span-3 space-y-3">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 font-mono">
                    Output Format
                  </label>
                  <div className="flex gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800/60">
                    <button 
                      onClick={() => setFormat("mp3")}
                      className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        format === "mp3"
                          ? "bg-slate-800 text-indigo-400 border border-slate-700/50"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      MP3
                    </button>
                    <button 
                      onClick={() => setFormat("wav")}
                      className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        format === "wav"
                          ? "bg-slate-800 text-indigo-400 border border-slate-700/50"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      WAV
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-500 italic px-1 font-medium">
                    {format === "mp3" ? "Compressed MP3 (ideal for web/sharing)" : "Lossless WAV (ideal for professional editing)"}
                  </div>
                </div>

                {/* Submit Action Generation button */}
                <div className="lg:col-span-5 flex flex-col justify-end gap-2">
                  <button
                    onClick={handleSynthesize}
                    disabled={isGenerating || !text.trim()}
                    className="w-full h-[50px] bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none shadow-lg shadow-indigo-600/10 cursor-pointer text-sm"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="h-4.5 w-4.5 animate-spin" />
                        Rendering audio...
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4.5 w-4.5" />
                        Generate Audio
                      </>
                    )}
                  </button>

                  {/* Separate Download Audio Button appearing after audio is generated */}
                  {audioUrl && (
                    <motion.a
                      href={audioUrl}
                      download={`Vocalize_Export_${selectedVoice.toLowerCase()}.${format}`}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="w-full h-[50px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] shadow-lg shadow-emerald-600/10 cursor-pointer text-sm"
                    >
                      <Download className="h-4.5 w-4.5" />
                      Download Audio File
                    </motion.a>
                  )}
                </div>
              </section>

              {/* Status / Preview prompt bar */}
              <div className="px-1 min-h-[24px]">
                <AnimatePresence mode="wait">
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="text-xs text-red-400 flex items-center gap-1.5"
                    >
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      <span>{error}</span>
                    </motion.div>
                  )}
                  {success && !error && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="text-xs text-green-400 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                      <span>Audio compiled successfully! Selected voice profile: {activeVoiceDetail.name} ({activeVoiceDetail.badge}).</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            </div>
          )}
        </AnimatePresence>

        {/* Visualizer / Playback Controller (Sleek Theme implementation) */}
        <AnimatePresence>
          {audioUrl && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-2xl backdrop-blur-md space-y-4"
            >
              
              {/* Top Row: Song info and download button */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-900/40 text-indigo-400 shadow-inner">
                    <AudioLines className="h-5 w-5 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      Synthesized Clip ({selectedVoice})
                    </h4>
                    <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mt-0.5">
                      {format} format • 24,000Hz PCM render
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {/* Share/Copy link fallback (non-visual only) */}
                  <a
                    href={audioUrl}
                    download={`Vocalize_Export_${selectedVoice.toLowerCase()}.${format}`}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-emerald-600/10 active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download File
                  </a>
                </div>
              </div>

              {/* Central Progress and Media Controls container */}
              <div className="flex flex-col md:flex-row items-center gap-4 pt-2">
                
                {/* Media Play control */}
                <button
                  type="button"
                  onClick={handlePlayPause}
                  className="h-10 w-10 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="h-4.5 w-4.5" />
                  ) : (
                    <Play className="h-4.5 w-4.5 fill-current ml-0.5" />
                  )}
                </button>

                {/* Progress Tracking Seeker */}
                <div className="flex-1 w-full flex items-center gap-3">
                  <span className="text-[10px] font-mono text-slate-500 min-w-[32px]">
                    {formatTime(currentTime)}
                  </span>
                  
                  <div className="flex-1 relative group h-1 bg-slate-800 rounded-full cursor-pointer transition-all hover:h-1.5">
                    <div
                      className="absolute left-0 top-0 bottom-0 bg-indigo-500 rounded-full group-hover:bg-indigo-400"
                      style={{ width: `${progressPercentage}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={progressPercentage || 0}
                      onChange={(e) => handleSeek(parseFloat(e.target.value))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>

                  <span className="text-[10px] font-mono text-slate-500 min-w-[32px] text-right">
                    {formatTime(duration)}
                  </span>
                </div>

                {/* Audio speaker / volume controls */}
                <div className="flex items-center gap-2 min-w-[110px]">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="text-slate-500 hover:text-slate-300 transition-colors cursor-pointer p-1"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    className="flex-1 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none"
                  />
                </div>

              </div>

            </motion.div>
          )}
        </AnimatePresence>

        {/* System telemetry status line */}
        <footer className="flex items-center gap-4 px-2 mt-auto pt-6 text-[10px] text-slate-600 font-mono uppercase">
          <div className="flex-1 h-[1px] bg-slate-900" />
          <div className="flex items-center gap-2">
            <span className="h-1 w-1 bg-emerald-500 rounded-full animate-pulse" />
            <span>System Ready • Neural Engine Active</span>
          </div>
        </footer>

      </main>
    </div>
  );
}
