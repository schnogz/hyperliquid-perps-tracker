'use client';

import { useEffect, useRef, useState } from 'react';

type PriceDirection = 'up' | 'down' | null;

// simple hook to determine the direction of price movement in order to color code price
export function usePriceDirection(price: number | null): PriceDirection {
  const [direction, setDirection] = useState<PriceDirection>(null);
  const prevRef = useRef<number | null>(null);

  useEffect(() => {
    if (price === null) {
      prevRef.current = null;
      // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
      setDirection(null);
      return;
    }

    const prev = prevRef.current;
    prevRef.current = price;

    if (prev === null) {
      return;
    }

    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setDirection(price >= prev ? 'up' : 'down');
  }, [price]);

  return direction;
}
