import { getActiveTab, initialNavigationState, navigationReducer } from './navigation-state';

describe('student navigation state', () => {
  it('opens detail and returns to the originating tab', () => {
    const explore = navigationReducer(initialNavigationState, { type: 'RESET_TAB', tab: 'Explore' });
    const detail = navigationReducer(explore, { type: 'PUSH_DETAIL', id: 'post-1' });
    expect(detail.stack[1]).toEqual({ name: 'Detail', id: 'post-1' });
    expect(navigationReducer(detail, { type: 'GO_BACK' })).toEqual(explore);
  });

  it('returns from contributions to the profile root', () => {
    const profile = navigationReducer(initialNavigationState, { type: 'RESET_TAB', tab: 'Profile' });
    const contributions = navigationReducer(profile, { type: 'PUSH_CONTRIBUTIONS' });
    expect(getActiveTab(contributions)).toBe('Profile');
    expect(navigationReducer(contributions, { type: 'GO_BACK' })).toEqual(profile);
  });

  it('opens notifications and returns to the originating tab', () => {
    const home = navigationReducer(initialNavigationState, { type: 'RESET_TAB', tab: 'Home' });
    const notifications = navigationReducer(home, { type: 'PUSH_NOTIFICATIONS' });
    expect(notifications.stack[1]).toEqual({ name: 'Notifications' });
    expect(getActiveTab(notifications)).toBe('Home');
    expect(navigationReducer(notifications, { type: 'GO_BACK' })).toEqual(home);
  });

  it('never pops the root tab', () => {
    expect(navigationReducer(initialNavigationState, { type: 'GO_BACK' })).toEqual(initialNavigationState);
  });
});
