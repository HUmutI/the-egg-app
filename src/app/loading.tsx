export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-butter">
      <img
        src="/favicon.svg"
        alt=""
        width={40}
        height={40}
        className="animate-pulse"
      />
    </div>
  );
}
