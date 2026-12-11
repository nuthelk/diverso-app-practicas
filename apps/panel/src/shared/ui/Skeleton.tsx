export default function Skeleton({ className = 'h-24 rounded-sheet' }: { className?: string }) {
  return <div className={`breathe bg-sunken ${className}`}></div>;
}
