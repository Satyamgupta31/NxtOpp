import { AdminController } from '../src/modules/admin/admin.controller';
import { AdminService } from '../src/modules/admin/admin.service';

jest.mock('../src/modules/admin/admin.service', () => ({
  AdminService: {
    getUsers: jest.fn(),
    getAllPosts: jest.fn(),
    getAuditLogs: jest.fn()
  }
}));

function response() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn()
  } as any;
}

describe('AdminController paginated response contracts', () => {
  it('wraps users, opportunities and audit logs in the shared envelope with meta', async () => {
    (AdminService.getUsers as jest.Mock).mockResolvedValue({ users: [{ id: 'u1' }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } });
    (AdminService.getAllPosts as jest.Mock).mockResolvedValue({ posts: [{ id: 'p1' }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } });
    (AdminService.getAuditLogs as jest.Mock).mockResolvedValue({ logs: [{ id: 'l1' }], meta: { page: 1, limit: 30, total: 1, totalPages: 1 } });

    const usersRes = response(); await AdminController.getUsers({ query: {} } as any, usersRes, jest.fn());
    const postsRes = response(); await AdminController.getPosts({ query: {} } as any, postsRes, jest.fn());
    const logsRes = response(); await AdminController.getAuditLogs({ query: {} } as any, logsRes, jest.fn());

    expect(usersRes.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: [{ id: 'u1' }], meta: expect.objectContaining({ total: 1 }) }));
    expect(postsRes.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: [{ id: 'p1' }], meta: expect.objectContaining({ total: 1 }) }));
    expect(logsRes.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: [{ id: 'l1' }], meta: expect.objectContaining({ total: 1 }) }));
  });
});

