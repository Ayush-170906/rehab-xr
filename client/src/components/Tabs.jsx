// Tabs the usual way: arrow keys move between them, only the chosen one is in the Tab order.
// Each panel is `id="panel-<id>"`, labelled by `tab-<id>`.
export default function Tabs({ label, tabs, chosen, onChoose }) {
  function move(event, index) {
    const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const [id] = tabs[(to + tabs.length) % tabs.length];
    onChoose(id);
    document.getElementById(`tab-${id}`)?.focus();
  }
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map(([id, name], index) => (
        <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`panel-${id}`} aria-selected={chosen === id} tabIndex={chosen === id ? 0 : -1} onClick={() => onChoose(id)} onKeyDown={(event) => move(event, index)}>
          {name}
        </button>
      ))}
    </div>
  );
}
