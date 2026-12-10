import ModalShell from './ModalShell.jsx';
import { WheelItemVisual } from '../ui/WheelIcons.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { buildOrderedWheelCatalog } from '../../utils/wheelItems.js';

export default function WheelCustomizeModal() {
  const {
    isAdmin,
    homeReady,
    homeHidden,
    wheelPrefs,
    updateWheelPrefs,
    resetWheelPrefs,
    openNotifications,
    closeModal,
  } = useApp();

  const orderedItems = buildOrderedWheelCatalog({ isAdmin, homeReady, homeHidden, wheelPrefs });
  const hiddenSet = new Set(wheelPrefs.hiddenIds || []);

  const isItemShown = (id) => {
    if (id === 'alerts') return wheelPrefs.showAlertsButton !== false && !hiddenSet.has('alerts');
    return !hiddenSet.has(id);
  };

  const toggleItem = (id) => {
    if (id === 'alerts') {
      const nextShow = !isItemShown('alerts');
      const nextHidden = nextShow
        ? (wheelPrefs.hiddenIds || []).filter((x) => x !== 'alerts')
        : [...new Set([...(wheelPrefs.hiddenIds || []), 'alerts'])];
      updateWheelPrefs({ showAlertsButton: nextShow, hiddenIds: nextHidden });
      return;
    }
    const currentlyShown = !hiddenSet.has(id);
    const visibleCount = orderedItems.filter((item) => isItemShown(item.id)).length;
    if (currentlyShown && visibleCount <= 2) return; // Keep at least 2 items on the wheel
    const nextHidden = currentlyShown
      ? [...new Set([...(wheelPrefs.hiddenIds || []), id])]
      : (wheelPrefs.hiddenIds || []).filter((x) => x !== id);
    updateWheelPrefs({ hiddenIds: nextHidden });
  };

  const moveItem = (index, delta) => {
    const ids = orderedItems.map((i) => i.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    updateWheelPrefs({ orderIds: ids });
  };

  return (
    <ModalShell title="Customize Bottom Wheel & Alerts" onClose={closeModal} maxW="max-w-lg">
      {/* Notifications toggles */}
      <div className="border-2 border-ink dark:border-line rounded-xl bg-paper p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-extrabold uppercase text-ink dark:text-fg">Notifications control</span>
          <button
            type="button"
            onClick={openNotifications}
            className="font-mono text-[11px] font-bold underline text-cobalt dark:text-[#7AA2FF] cursor-pointer"
          >
            Open alerts →
          </button>
        </div>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-sm font-medium">Show Alerts button in bottom wheel</span>
          <input
            type="checkbox"
            className="w-5 h-5 accent-ink dark:accent-[#FFE600] cursor-pointer"
            checked={isItemShown('alerts')}
            onChange={() => toggleItem('alerts')}
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-sm font-medium">Pop-up alerts when organizer sends a message</span>
          <input
            type="checkbox"
            className="w-5 h-5 accent-ink dark:accent-[#FFE600] cursor-pointer"
            checked={wheelPrefs.livePopups !== false}
            onChange={(e) => updateWheelPrefs({ livePopups: e.target.checked })}
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer pt-1 border-t border-ink/15 dark:border-line/35">
          <span className="text-sm font-medium">Put tabs with active tasks first</span>
          <input
            type="checkbox"
            className="w-5 h-5 accent-ink dark:accent-[#FFE600] cursor-pointer"
            checked={wheelPrefs.prioritizeTasks !== false}
            onChange={(e) => updateWheelPrefs({ prioritizeTasks: e.target.checked })}
          />
        </label>
      </div>

      {/* Show / hide & reorder each item */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-extrabold uppercase text-ink dark:text-fg">
            Choose what appears in your wheel
          </span>
          <button
            type="button"
            onClick={resetWheelPrefs}
            className="font-mono text-[11px] font-bold underline text-mute hover:text-ink dark:hover:text-fg cursor-pointer"
          >
            Reset default
          </button>
        </div>

        <div className="divide-y-2 divide-ink/10 dark:divide-line/25 border-2 border-ink dark:border-line rounded-xl overflow-hidden bg-white dark:bg-[#1B1E26] max-h-64 overflow-y-auto">
          {orderedItems.map((item, idx) => {
            const shown = isItemShown(item.id);
            return (
              <div
                key={item.id}
                className={`px-3 py-2 flex items-center justify-between gap-2 ${shown ? 'bg-white dark:bg-[#1B1E26]' : 'bg-paper/70 opacity-70'}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <WheelItemVisual item={item} className="w-7 h-7" />
                  <span className="font-mono text-xs font-extrabold uppercase truncate">{item.label}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Move ${item.label} up`}
                    className="w-7 h-7 border border-ink/40 dark:border-line rounded-lg bg-paper text-xs font-bold disabled:opacity-30 cursor-pointer"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedItems.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Move ${item.label} down`}
                    className="w-7 h-7 border border-ink/40 dark:border-line rounded-lg bg-paper text-xs font-bold disabled:opacity-30 cursor-pointer"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    className={`border-2 border-ink rounded-lg px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase cursor-pointer transition ${
                      shown ? 'bg-neon text-ink' : 'bg-white dark:bg-[#232732] text-mute'
                    }`}
                  >
                    {shown ? 'Shown' : 'Hidden'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end pt-2 border-t-2 border-ink dark:border-line">
        <button type="button" className="btn bg-sun text-ink text-xs" onClick={closeModal}>
          Done ✓
        </button>
      </div>
    </ModalShell>
  );
}
