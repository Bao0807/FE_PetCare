'use client';

import { createContext, useContext, type DragEvent, type RefObject } from 'react';

export interface WidgetCardContextValue {
  cardRef: RefObject<HTMLDivElement | null>;
  widgetTitle: string;
  isCustomizing: boolean;
  onHandleDragStart: (e: DragEvent<HTMLElement>) => void;
  onHandleDragEnd: () => void;
}

export const WidgetCardContext = createContext<WidgetCardContextValue | null>(null);

export function useWidgetCardContext(): WidgetCardContextValue | null {
  return useContext(WidgetCardContext);
}
