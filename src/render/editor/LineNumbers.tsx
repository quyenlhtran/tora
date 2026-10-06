export function LineNumbers({ source }: { source: string }) {
  return <div className="line-numbers" aria-hidden="true">
    {source.split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}
  </div>
}
