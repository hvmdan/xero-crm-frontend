import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { recommend, scoreLead, summarize } = vi.hoisted(() => ({
  recommend: vi.fn(),
  scoreLead: vi.fn(),
  summarize: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/api/ai', () => ({ aiApi: { recommend, scoreLead, summarize } }));

import { AiInsightsPanel } from './AiInsightsPanel';

function renderPanel(entityType: 'lead' | 'customer' | 'deal', entityId: string) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AiInsightsPanel entityType={entityType} entityId={entityId} />
    </QueryClientProvider>,
  );
}

describe('AiInsightsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders lead scoring and recommendations', async () => {
    recommend.mockResolvedValue({
      data: {
        entityType: 'lead',
        entityId: 'lead-1',
        recommendations: [{ action: 'Call now', reason: 'High engagement', priority: 'HIGH' }],
      },
    });
    scoreLead.mockResolvedValue({
      data: {
        leadId: 'lead-1',
        score: 82,
        rationale: 'Strong fit',
        factors: [{ label: 'Budget', points: 30 }],
        previousScore: 70,
      },
    });

    renderPanel('lead', 'lead-1');
    await userEvent.click(screen.getByRole('button', { name: /analyze/i }));

    expect(await screen.findByText('82')).toBeInTheDocument();
    expect(await screen.findByText('Call now')).toBeInTheDocument();
    expect(recommend).toHaveBeenCalledWith('lead', 'lead-1');
    expect(scoreLead).toHaveBeenCalledWith('lead-1');
  });

  it('clears stale insights when the record changes', async () => {
    recommend.mockResolvedValue({
      data: { entityType: 'lead', entityId: 'lead-1', recommendations: [] },
    });
    scoreLead.mockResolvedValue({
      data: {
        leadId: 'lead-1',
        score: 82,
        rationale: 'Strong fit',
        factors: [],
        previousScore: null,
      },
    });

    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const panel = (entityId: string) => (
      <QueryClientProvider client={queryClient}>
        <AiInsightsPanel entityType="lead" entityId={entityId} />
      </QueryClientProvider>
    );
    const { rerender } = render(panel('lead-1'));
    await userEvent.click(screen.getByRole('button', { name: /analyze/i }));
    expect(await screen.findByText('82')).toBeInTheDocument();

    rerender(panel('lead-2'));
    expect(screen.getByText(/Run the analysis to generate/i)).toBeInTheDocument();
    expect(screen.queryByText('82')).not.toBeInTheDocument();
  });

  it('renders customer summarization', async () => {
    recommend.mockResolvedValue({
      data: { entityType: 'customer', entityId: 'cust-1', recommendations: [] },
    });
    summarize.mockResolvedValue({
      data: {
        customerId: 'cust-1',
        summary: '2 interaction(s) on record.',
        highlights: ['Discovery call'],
        counts: { activities: 2, notes: 1, deals: 1, openDeals: 1, openTasks: 1 },
      },
    });

    renderPanel('customer', 'cust-1');
    await userEvent.click(screen.getByRole('button', { name: /analyze/i }));

    expect(await screen.findByText('2 interaction(s) on record.')).toBeInTheDocument();
    expect(await screen.findByText('Discovery call')).toBeInTheDocument();
    expect(summarize).toHaveBeenCalledWith('cust-1');
  });
});
