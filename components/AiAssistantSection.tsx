import {useEffect, useRef, useState, type FormEvent} from 'react';
import {ArrowRight, RotateCcw, Send, Wrench} from 'lucide-react';
import type {ChatMessage, DeviceType} from '../types';

interface AiAssistantSectionProps {
  businessName: string;
  onRequestService: (device: DeviceType, complaint: string) => void;
}

const QUICK_SYMPTOMS: Array<{label: string; device: DeviceType}> = [
  {label: 'Sinyal parabola hilang', device: 'Parabola'},
  {label: 'Receiver mode on / mata merah', device: 'Receiver'},
  {label: 'TV ada suara tanpa gambar', device: 'TV LED'},
  {label: 'Gambar TV pecah / patah-patah', device: 'Parabola'},
];

function createWelcomeMessage(businessName: string): ChatMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    timestamp: Date.now(),
    text: `Halo! Saya Asisten Teknisi AI dari ${businessName}. Ceritakan gejala kerusakan parabola, receiver, atau TV Anda—saya bantu diagnosa awal secara aman sebelum Anda memutuskan memanggil teknisi.`,
  };
}

// Safe inline bold & line formatter (no dangerouslySetInnerHTML)
function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p
        key={lineIdx}
        className={`${line.trim() === '' ? 'h-2' : 'leading-relaxed'} ${
          lineIdx > 0 && line.trim() !== '' ? 'mt-1.5' : ''
        }`}
      >
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-semibold text-navy-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={partIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export function AiAssistantSection({
  businessName,
  onRequestService,
}: AiAssistantSectionProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(businessName),
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastUserComplaint, setLastUserComplaint] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages, isLoading]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setLastUserComplaint(trimmed);
    setInput('');
    setErrorMsg('');
    setIsLoading(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({role: m.role, text: m.text}));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({messages: apiMessages, businessName}),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        suggestService?: boolean;
        detectedDevice?: DeviceType;
      };

      if (!res.ok || !data.reply) {
        throw new Error(
          data.error || 'Gagal mendapatkan jawaban dari Asisten Teknisi AI. Silakan coba lagi.',
        );
      }

      const replyMessage: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: Date.now(),
        suggestService: data.suggestService,
        detectedDevice: data.detectedDevice,
      };
      setMessages((prev) => [...prev, replyMessage]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan jaringan. Silakan periksa koneksi internet Anda.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  function handleReset() {
    setMessages([createWelcomeMessage(businessName)]);
    setErrorMsg('');
    setLastUserComplaint('');
    setInput('');
  }

  return (
    <section aria-labelledby="ai-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">03 · Diagnosa Awal</p>
          <h2
            id="ai-heading"
            className="mt-1 text-2xl md:text-3xl font-bold tracking-tight text-navy-900"
          >
            Tanya Asisten Teknisi AI
          </h2>
          <p className="mt-2 text-sm md:text-base text-slate-600 leading-relaxed">
            Konsultasi gratis seputar gejala kerusakan ringan seperti sinyal hilang, receiver mode on/mata merah, atau TV ada suara tanpa gambar.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-navy-900 self-start sm:self-auto whitespace-nowrap shrink-0 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Mulai Ulang Chat
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Quick Symptoms Sidebar / Top Scroller on Mobile */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-navy-900">Keluhan Umum</h3>
            <p className="mt-1 text-xs text-slate-500">
              Ketuk salah satu gejala di bawah untuk diagnosa instan:
            </p>
            <div className="mt-3.5 flex flex-col gap-2">
              {QUICK_SYMPTOMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void sendMessage(item.label)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 transition-colors hover:border-navy-700/40 hover:bg-white hover:text-navy-900 disabled:opacity-50"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <Wrench className="h-5 w-5 text-accent-600 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-navy-900">Butuh Perbaikan Langsung?</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Untuk kerusakan fisik seperti ganti LNB, arah parabola di atap, atau lampu backlight TV mati, sebaiknya panggil teknisi berpengalaman.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onRequestService('Parabola', lastUserComplaint || '')
                  }
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 transition-colors whitespace-nowrap"
                >
                  Buka Form Panggil Servis
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Chat Container */}
        <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden min-h-[480px] max-h-[680px]">
          {/* Chat Header */}
          <div className="flex items-center justify-between bg-navy-900 px-5 py-3.5 text-white shrink-0">
            <div>
              <div className="text-sm font-bold">Asisten Teknisi AI</div>
              <div className="text-xs text-slate-300">
                Panduan diagnosa awal parabola &amp; elektronik
              </div>
            </div>
          </div>

          {/* Messages */}
          <div
            className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70"
            role="log"
            aria-live="polite"
            aria-label="Riwayat percakapan diagnosa"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-navy-900 text-white rounded-br-sm'
                      : 'bg-white text-slate-700 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <div>{renderFormattedText(msg.text)}</div>
                  )}
                </div>

                {msg.role === 'assistant' && msg.suggestService && (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestService(
                        msg.detectedDevice || 'Parabola',
                        lastUserComplaint,
                      )
                    }
                    className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-accent-700 whitespace-nowrap"
                  >
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                    Panggil Tukang Servis ({msg.detectedDevice || 'Parabola'})
                  </button>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                  Menganalisis gejala kerusakan...
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Area */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-white p-3 sm:p-4 flex items-end gap-2 shrink-0"
          >
            <label htmlFor="ai-chat-input" className="sr-only">
              Tulis gejala kerusakan perangkat Anda
            </label>
            <textarea
              id="ai-chat-input"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Contoh: TV LED saya ada suara tapi layar gelap..."
              disabled={isLoading}
              className="flex-1 min-h-[46px] max-h-[120px] resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Kirim pertanyaan"
              className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl bg-accent-600 px-4 text-sm font-bold text-white transition-colors hover:bg-accent-700 disabled:bg-slate-300 disabled:text-slate-500 shrink-0"
            >
              <Send className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
