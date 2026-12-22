/**
 * Crisp monochrome line-art SVG icons (SF Symbols style).
 */
export function getBucketIcon(id, size = 16) {
  const attrs = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;

  switch (id) {
    case 'food':
      // Fork & knife
      return `<svg ${attrs}>
        <path d="M5 3v6a3 3 0 0 0 3 3v9" />
        <path d="M8 3v6" />
        <path d="M11 3v6a3 3 0 0 1-3 3" />
        <path d="M17 3v18" />
        <path d="M17 3c2.2 0 3 2.5 3 5.5S18.8 13 17 13" />
      </svg>`;

    case 'groceries':
      // Minimalist shopping basket
      return `<svg ${attrs}>
        <path d="M5 10h14l-1.5 9.5a1.5 1.5 0 0 1-1.5 1.3H8a1.5 1.5 0 0 1-1.5-1.3L5 10z" />
        <path d="M8.5 10L11 4.5" />
        <path d="M15.5 10L13 4.5" />
        <line x1="10" y1="14" x2="10" y2="17" />
        <line x1="14" y1="14" x2="14" y2="17" />
      </svg>`;

    case 'eating_out':
      // Minimalist coffee cup / dine-out cup
      return `<svg ${attrs}>
        <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z" />
        <path d="M16 10.5h1.8a2.2 2.2 0 0 1 0 4.4H16" />
        <line x1="7.5" y1="4.5" x2="7.5" y2="6.5" />
        <line x1="11.5" y1="4" x2="11.5" y2="6.5" />
      </svg>`;

    case 'delivery':
      // Minimalist delivery bag
      return `<svg ${attrs}>
        <path d="M6 8h12l1 12a1.5 1.5 0 0 1-1.5 1.6h-11A1.5 1.5 0 0 1 5 20L6 8z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
        <line x1="9.5" y1="13.5" x2="14.5" y2="13.5" />
      </svg>`;

    case 'clothes':
      // Minimalist t-shirt
      return `<svg ${attrs}>
        <path d="M8.5 4.5L5 6.5 2.5 10.5l3 2 1.8-2.2V20h9.4v-9.7l1.8 2.2 3-2-2.5-4-3.5-2a3.6 3.6 0 0 1-7 0z" />
      </svg>`;

    case 'care':
      // Minimalist heart outline
      return `<svg ${attrs}>
        <path d="M12 20s-7-4.6-8.8-9.2C2 7.6 4.2 4.5 7.5 4.5c1.9 0 3.4 1 4.5 2.4 1.1-1.4 2.6-2.4 4.5-2.4 3.3 0 5.5 3.1 4.3 6.3C19 15.4 12 20 12 20z" />
      </svg>`;

    case 'going_out':
      // Minimalist cocktail glass
      return `<svg ${attrs}>
        <path d="M5 4h14l-7 8.5L5 4z" />
        <line x1="12" y1="12.5" x2="12" y2="20" />
        <line x1="8.5" y1="20" x2="15.5" y2="20" />
      </svg>`;

    case 'transport':
      // Minimalist front-facing metro / train
      return `<svg ${attrs}>
        <rect x="5" y="3.5" width="14" height="13.5" rx="3.5" />
        <line x1="5" y1="10.5" x2="19" y2="10.5" />
        <circle cx="9" cy="14" r="0.8" fill="currentColor" stroke="none" />
        <circle cx="15" cy="14" r="0.8" fill="currentColor" stroke="none" />
        <path d="M8.5 17L6.5 20.5" />
        <path d="M15.5 17l2 3.5" />
      </svg>`;

    case 'bill':
      // Minimalist receipt / bill document
      return `<svg ${attrs}>
        <path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v15.5l-3-2-2.25 1.5-2.25-1.5-2.25 1.5-2.25-1.5-3 2V5A1.5 1.5 0 0 1 6 3.5z" />
        <line x1="9" y1="8.5" x2="15" y2="8.5" />
        <line x1="9" y1="12.5" x2="13" y2="12.5" />
      </svg>`;

    case 'subscription':
      // Minimalist card / recurring subscription
      return `<svg ${attrs}>
        <rect x="3" y="5.5" width="18" height="13" rx="3" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <line x1="7.5" y1="14.5" x2="11.5" y2="14.5" />
      </svg>`;

    case 'other':
      // Minimalist 4-square grid
      return `<svg ${attrs}>
        <rect x="4" y="4" width="6.5" height="6.5" rx="2" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" />
      </svg>`;

    case 'fixed':
      // Minimalist repeat / cycle
      return `<svg ${attrs}>
        <polyline points="17 2 21 6 17 10" />
        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
        <polyline points="7 22 3 18 7 14" />
        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      </svg>`;

    case 'income':
      // Minimalist wallet / arrow-down-left
      return `<svg ${attrs}>
        <path d="M17 7L7 17" />
        <polyline points="15 17 7 17 7 9" />
      </svg>`;

    default:
      // Fallback tag icon for custom buckets
      return `<svg ${attrs}>
        <path d="M12.5 3.5H6a2.5 2.5 0 0 0-2.5 2.5v6.5a2 2 0 0 0 .59 1.41l6.5 6.5a2 2 0 0 0 2.82 0l6-6a2 2 0 0 0 0-2.82l-6.5-6.5a2 2 0 0 0-1.41-.59z" />
        <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
      </svg>`;
  }
}
