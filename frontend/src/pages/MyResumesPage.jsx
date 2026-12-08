import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { useApp } from "@/context/AppContext";
import { downloadBlob } from "@/api/resumeApi";

export default function MyResumesPage() {
  const { resumeHistory } = useApp();

  return (
    <>
      <Navbar />
      <main className="max-w-[1100px] mx-auto px-6 lg:px-10 py-12 lg:py-16 pb-28">
        <p className="bh-eyebrow">── HISTORY</p>
        <h1 className="text-4xl sm:text-5xl font-bold uppercase mt-2 leading-tight">
          My{" "}
          <span className="bg-bauhaus-yellow px-2 border-[3px] border-black">
            Resumes
          </span>
        </h1>

        {resumeHistory.length === 0 ? (
          <div
            data-testid="empty-history"
            className="mt-12 bg-white border-[3px] border-black shadow-bauhaus-lg p-10 sm:p-14 text-center"
          >
            <div className="mx-auto w-20 h-20 relative mb-6">
              <div className="absolute inset-0 bg-bauhaus-blue border-[3px] border-black" />
              <div className="absolute top-3 left-3 w-10 h-10 bg-white border-[3px] border-black" />
            </div>
            <p className="text-2xl font-bold uppercase">No resumes yet</p>
            <p className="mt-3 text-bauhaus-ink/70">
              Generate one from the dashboard and it'll show up here.
            </p>
            <Link
              to="/dashboard"
              data-testid="go-dashboard-btn"
              className="inline-block mt-6 h-12 px-5 bg-black text-white border-[3px] border-black shadow-bauhaus font-bold uppercase tracking-wide leading-[2.5rem]"
            >
              Go to Dashboard →
            </Link>
          </div>
        ) : (
          <ul data-testid="history-list" className="mt-10 grid gap-5">
            {resumeHistory.map((item) => (
              <li
                key={item.id}
                data-testid={`history-item-${item.id}`}
                className="bg-white border-[3px] border-black shadow-bauhaus p-5 lg:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="bh-eyebrow text-bauhaus-ink/60">
                    {item.generatedAt}
                  </p>
                  <p className="font-bold text-lg truncate mt-1">
                    {item.fileName}
                  </p>
                  <p className="text-bauhaus-ink/70 truncate mt-1">
                    {item.jdPreview}…
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="bg-bauhaus-yellow px-3 py-2 border-[3px] border-black font-bold">
                    {item.changeCount ?? 0} edits
                  </span>
                  <button
                    type="button"
                    disabled={!item.pdfBlob}
                    onClick={() => {
                      if (item.pdfBlob) {
                        downloadBlob(item.pdfBlob, item.fileName || "resume.pdf");
                      }
                    }}
                    className="h-12 px-4 bg-black text-white border-[3px] border-black shadow-bauhaus font-bold uppercase disabled:opacity-40"
                  >
                    ↓ PDF
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
