export default function Loading() {
  return (
    <div className="min-h-screen bg-[#0b0f14] text-gray-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-5 animate-pulse">
        <div className="h-8 w-52 rounded-xl bg-[#141922] border border-[#232a36]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="h-24 rounded-2xl bg-[#141922] border border-[#232a36]" />
          <div className="h-24 rounded-2xl bg-[#141922] border border-[#232a36]" />
          <div className="h-24 rounded-2xl bg-[#141922] border border-[#232a36]" />
          <div className="h-24 rounded-2xl bg-[#141922] border border-[#232a36]" />
        </div>
        <div className="h-64 rounded-2xl bg-[#141922] border border-[#232a36]" />
      </div>
    </div>
  );
}
