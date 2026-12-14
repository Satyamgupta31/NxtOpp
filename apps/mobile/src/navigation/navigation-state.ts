import { ExploreParams, TabName } from './types';

export type StudentRoute =
  | { name: 'Tab'; tab: TabName; params?: ExploreParams }
  | { name: 'Detail'; id: string }
  | { name: 'Contributions' }
  | { name: 'Notifications' };

export interface NavigationState {
  stack: StudentRoute[];
}

export type NavigationAction =
  | { type: 'RESET_TAB'; tab: TabName; params?: ExploreParams }
  | { type: 'PUSH_DETAIL'; id: string }
  | { type: 'PUSH_CONTRIBUTIONS' }
  | { type: 'PUSH_NOTIFICATIONS' }
  | { type: 'GO_BACK' };

export const initialNavigationState: NavigationState = {
  stack: [{ name: 'Tab', tab: 'Home' }]
};

export function navigationReducer(state: NavigationState, action: NavigationAction): NavigationState {
  switch (action.type) {
    case 'RESET_TAB':
      return { stack: [{ name: 'Tab', tab: action.tab, params: action.params }] };
    case 'PUSH_DETAIL':
      return { stack: [...state.stack, { name: 'Detail', id: action.id }] };
    case 'PUSH_CONTRIBUTIONS':
      return { stack: [...state.stack, { name: 'Contributions' }] };
    case 'PUSH_NOTIFICATIONS':
      return { stack: [...state.stack, { name: 'Notifications' }] };
    case 'GO_BACK':
      return state.stack.length > 1 ? { stack: state.stack.slice(0, -1) } : state;
  }
}

export function getActiveTab(state: NavigationState): TabName {
  for (let index = state.stack.length - 1; index >= 0; index -= 1) {
    const route = state.stack[index];
    if (route.name === 'Tab') return route.tab;
  }
  return 'Home';
}
