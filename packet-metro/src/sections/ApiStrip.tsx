import { API_ENDPOINTS } from '../data/network';
import { isUsingMockApi } from '../api';
import { useMetro } from '../store/useMetro';

export function ApiStrip() {
  const liveEndpoint = useMetro((s) => s.liveEndpoint);

  return (
    <section className="bg-[#0b1320] text-white px-[22px] pt-8 pb-[70px]">
      <div className="max-w-[1240px] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display font-black text-[clamp(26px,3.6vw,44px)] leading-none tracking-[-0.04em] m-0">
            Wired to your real API.
          </h2>
          <span className="font-body text-[12px] font-bold px-3 py-1 rounded-full border border-white/25 text-[#d6dcea]">
            Adapter: {isUsingMockApi ? 'MockApiClient (Local C++ Port)' : 'HttpApiClient (Live C++ Server)'}
          </span>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3.5 mt-1.5">
          {API_ENDPOINTS.map((ep) => {
            const isLive = liveEndpoint === ep.id;
            return (
              <div
                key={ep.id}
                className={`border-[1.5px] rounded-[16px] p-4 font-medium text-[14px] transition-all duration-200 ${
                  isLive
                    ? 'border-[#5af0b0] bg-white/10 text-white shadow-[0_0_20px_rgba(90,240,176,0.2)]'
                    : 'border-white/30 text-[#c6cee0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <b className="font-display font-extrabold text-[15px] text-white">{ep.label}</b>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider transition-opacity ${
                      isLive ? 'text-[#5af0b0] opacity-100' : 'text-[#8d98ad] opacity-60'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isLive ? 'bg-[#5af0b0] animate-ping' : 'bg-[#6f7d99]'
                      }`}
                    />
                    live
                  </span>
                </div>
                <code className="text-[#ffd100] font-bold text-[13px] font-body">
                  {ep.method} {ep.path}
                </code>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
