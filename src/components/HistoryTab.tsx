import React, { useEffect, useState } from "react";

type HistoryItem = {
  original: string;
  processed: string;
  timestamp: number;
};

const HistoryTab = () => {
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("imageHistory");
      const parsed = stored ? JSON.parse(stored) : [];
      setHistory(parsed);
    } catch (err) {
      console.error("Error reading history:", err);
      setHistory([]);
    }
  }, []);

  // ✅ Download function (FIXED)
  const handleDownload = async (url: string) => {
    const res = await fetch(url);
    const blob = await res.blob();

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "background-removed.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">
        Image Background Removal History
      </h2>

      {history.length === 0 ? (
        <p className="text-muted-foreground">
          No history available.
        </p>
      ) : (
        <div className="grid gap-4">
          {history.map((item, index) => (
            <div
              key={index}
              className="flex items-center gap-4 p-4 border rounded-xl"
            >
              {/* Original */}
              <img
                src={item.original}
                alt="Original"
                className="w-24 h-24 object-cover rounded"
              />

              {/* Processed */}
              <img
                src={item.processed}
                alt="Processed"
                className="w-24 h-24 object-cover rounded"
              />

              {/* Info + Button */}
              <div className="flex flex-col">
                <p className="text-sm text-muted-foreground">
                  {new Date(item.timestamp).toLocaleString()}
                </p>

                <button
                  onClick={() => handleDownload(item.processed)}
                  className="btn-primary mt-2"
                >
                  Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HistoryTab;