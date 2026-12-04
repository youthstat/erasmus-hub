import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';

export function HomeHouseIcon({ className = 'w-6 h-6 sm:w-7 sm:h-7' }) {
  return (
    <img
      src={CUSTOM_STICKERS.navHome}
      alt=""
      className={`${className} object-contain shrink-0 pointer-events-none select-none`}
      draggable={false}
    />
  );
}

export function WheelGearIcon({ className = 'w-4 h-4' }) {
  return (
    <img
      src={CUSTOM_STICKERS.navSettings}
      alt=""
      className={`${className} object-contain shrink-0 pointer-events-none select-none`}
      draggable={false}
    />
  );
}

export function WheelItemVisual({ item, className = 'w-6 h-6 sm:w-7 sm:h-7' }) {
  if (item?.icon === 'house' || item?.id === 'home') {
    return <HomeHouseIcon className={className} />;
  }
  return (
    <img
      src={item?.img}
      alt=""
      className={`${className} object-contain shrink-0 pointer-events-none select-none`}
      draggable={false}
    />
  );
}
