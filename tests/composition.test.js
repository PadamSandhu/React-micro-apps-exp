import { act, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { createEventBus } from '../shared/eventBus';
import { mountHostShell } from '../container/src/HostShell';

describe('runtime micro-frontend composition & persistent header', () => {
  let rootEl;
  let bus;
  let shell;

  beforeEach(() => {
    rootEl = document.createElement('div');
    document.body.appendChild(rootEl);
    bus = createEventBus(window);
    act(() => {
      shell = mountHostShell(rootEl, { bus, initialRoute: '/catalog' });
    });
  });

  afterEach(() => {
    if (shell) {
      act(() => {
        shell.destroy();
      });
    }
    bus.destroy();
    if (rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
  });

  test('keeps persistent header DOM node and local input state alive across route transitions', () => {
    const headerQueries = within(shell.headerSlot);
    const initialHeaderEl = headerQueries.getByTestId('persistent-header');
    const noteInput = headerQueries.getByTestId('header-session-note');
    const catalogTab = headerQueries.getByTestId('nav-link-catalog');
    const ordersTab = headerQueries.getByTestId('nav-link-orders');

    expect(catalogTab).toHaveAttribute('aria-current', 'page');
    expect(ordersTab).not.toHaveAttribute('aria-current');
    expect(within(shell.contentSlot).getByTestId('catalog-app')).toBeInTheDocument();

    fireEvent.change(noteInput, { target: { value: 'Q2 hardware refresh' } });
    expect(noteInput).toHaveValue('Q2 hardware refresh');

    fireEvent.click(ordersTab);

    expect(within(shell.contentSlot).queryByTestId('catalog-app')).toBeNull();
    expect(within(shell.contentSlot).getByTestId('orders-app')).toBeInTheDocument();
    expect(ordersTab).toHaveAttribute('aria-current', 'page');
    expect(catalogTab).not.toHaveAttribute('aria-current');

    expect(headerQueries.getByTestId('persistent-header')).toBe(initialHeaderEl);
    expect(headerQueries.getByTestId('header-session-note')).toHaveValue('Q2 hardware refresh');
    expect(shell.orchestrator.getDiagnostics().headerMountCount).toBe(1);

    fireEvent.click(within(shell.contentSlot).getByTestId('orders-back-catalog'));

    expect(within(shell.contentSlot).getByTestId('catalog-app')).toBeInTheDocument();
    expect(catalogTab).toHaveAttribute('aria-current', 'page');
    expect(headerQueries.getByTestId('persistent-header')).toBe(initialHeaderEl);
    expect(headerQueries.getByTestId('header-session-note')).toHaveValue('Q2 hardware refresh');
    expect(shell.orchestrator.getDiagnostics().headerMountCount).toBe(1);
  });

  test('synchronizes cart badges, auth gating, and order notifications across micro-apps with zero listener leaks', () => {
    const headerQueries = within(shell.headerSlot);
    const baselineListeners = bus.getListenerCount();

    fireEvent.click(within(shell.contentSlot).getByTestId('add-kbd-split'));
    fireEvent.click(within(shell.contentSlot).getByTestId('add-kbd-split'));
    fireEvent.click(within(shell.contentSlot).getByTestId('add-mic-cardioid'));

    expect(headerQueries.getByTestId('header-cart-badge')).toHaveTextContent(
      'Draft: 3 ($410.00)'
    );

    fireEvent.click(within(shell.contentSlot).getByTestId('catalog-go-orders'));

    const ordersQueries = within(shell.contentSlot);
    expect(ordersQueries.getByTestId('orders-app')).toBeInTheDocument();
    expect(ordersQueries.getByTestId('orders-draft-total')).toHaveTextContent(
      'Draft Total: $410.00'
    );

    fireEvent.click(headerQueries.getByTestId('header-auth-toggle'));
    expect(headerQueries.getByTestId('header-auth-toggle')).toHaveTextContent('Sign in');
    expect(ordersQueries.getByTestId('orders-submit-btn')).toBeDisabled();
    expect(ordersQueries.getByTestId('orders-auth-warning')).toBeInTheDocument();

    fireEvent.click(headerQueries.getByTestId('header-auth-toggle'));
    expect(ordersQueries.getByTestId('orders-submit-btn')).not.toBeDisabled();

    fireEvent.click(ordersQueries.getByTestId('orders-submit-btn'));

    expect(ordersQueries.getByTestId('order-row-ORD-1042')).toHaveTextContent(
      'Mechanical Split Keyboard (x2), USB Cardioid Condenser Mic (x1)'
    );
    expect(headerQueries.getByTestId('header-cart-badge')).toHaveTextContent(
      'Draft: 0 ($0.00)'
    );
    expect(headerQueries.getByTestId('header-notifications-badge')).toHaveTextContent(
      'Alerts: 1'
    );

    fireEvent.click(ordersQueries.getByTestId('orders-clear-notifications'));
    expect(headerQueries.getByTestId('header-notifications-badge')).toHaveTextContent(
      'Alerts: 0'
    );

    act(() => {
      shell.orchestrator.navigate('/catalog');
    });
    expect(bus.getListenerCount()).toBe(baselineListeners);

    act(() => {
      shell.destroy();
    });
    shell = null;
    expect(bus.getListenerCount()).toBe(0);
  });
});
