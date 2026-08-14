import { VIEW_LABEL } from './rules';
import type { ActivePane, Mark, Photos, Session, SideIndex } from './types';

export function availablePanes(photos: Photos): ActivePane[] {
  const panes: ActivePane[] = [];
  if (photos.front) panes.push({ view: 'front' });
  if (photos.back) panes.push({ view: 'back' });
  photos.sides.forEach((_, index) => {
    panes.push({ view: 'side', sideIndex: index as SideIndex });
  });
  return panes;
}

export function paneKey(pane: ActivePane) {
  return pane.view === 'side' ? `side-${pane.sideIndex}` : pane.view;
}

export function paneLabel(pane: ActivePane) {
  if (pane.view === 'side') return `侧面${pane.sideIndex + 1}`;
  return VIEW_LABEL[pane.view];
}

export function paneSrc(photos: Photos, pane: ActivePane) {
  if (pane.view === 'front') return photos.front;
  if (pane.view === 'back') return photos.back;
  return photos.sides[pane.sideIndex] ?? null;
}

export function marksForPane(marks: Mark[], pane: ActivePane) {
  if (pane.view !== 'side') {
    return marks.filter((mark) => mark.view === pane.view);
  }
  return marks.filter(
    (mark) => mark.view === 'side' && mark.sideIndex === pane.sideIndex
  );
}

export function parsePaneKey(value: string): ActivePane | null {
  if (value === 'front' || value === 'back') return { view: value };
  if (value.startsWith('side-')) {
    const index = Number(value.slice(5));
    if (index === 0 || index === 1 || index === 2) {
      return { view: 'side', sideIndex: index };
    }
  }
  return null;
}

export function marksForSessionPane(session: Session, pane: ActivePane) {
  return marksForPane(session.marks, pane);
}
