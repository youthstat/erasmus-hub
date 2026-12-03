export function HomeHouseIcon({ className = 'w-6 h-6 sm:w-7 sm:h-7' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 pointer-events-none select-none`}
    >
      {/* Chimney */}
      <rect
        x="31"
        y="9"
        width="6.5"
        height="11"
        rx="1.5"
        fill="#D96B43"
        stroke="#1B1915"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* House body */}
      <path
        d="M10 21.5H38V39C38 40.6569 36.6569 42 35 42H13C11.3431 42 10 40.6569 10 39V21.5Z"
        fill="#FFF5DC"
        stroke="#1B1915"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Pitched coral roof */}
      <path
        d="M5 23L24 7.5L43 23H5Z"
        fill="#E84C3D"
        stroke="#1B1915"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Roof highlight */}
      <path
        d="M11.5 20L24 10L30 14.8"
        stroke="#FF9B8C"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Front wooden door */}
      <path
        d="M16 42V29.5C16 27.8431 17.3431 26.5 19 26.5H23C24.6569 26.5 26 27.8431 26 29.5V42H16Z"
        fill="#A46234"
        stroke="#1B1915"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Doorknob */}
      <circle cx="23.3" cy="34.5" r="1.4" fill="#FFE200" />
      {/* Sunny window */}
      <rect
        x="29.5"
        y="26.5"
        width="5.5"
        height="6"
        rx="1.2"
        fill="#FFE200"
        stroke="#1B1915"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WheelGearIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 pointer-events-none select-none`}
    >
      <path
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 0 0-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 0 0-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 0 0-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 0 0-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 0 0 1.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065Z"
        fill="#FFFFFF"
        stroke="#222222"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="12"
        r="3.1"
        fill="#FFFFFF"
        stroke="#222222"
        strokeWidth="1.8"
      />
    </svg>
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
