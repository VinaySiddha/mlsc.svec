import { goFetch } from './core';

export interface InitiatePaymentData {
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  purpose: string;
  originUrl: string;
  type?: 'donation' | 'event';
  eventId?: string;
  registrationData?: any;
}

export async function createCashfreeOrderAction(data: {
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  originUrl: string;
  purpose?: string;
}) {
  const res = await goFetch<any>('/v1/payments/cashfree/order', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function verifyCashfreeOrderAction(orderId: string) {
  if (orderId.startsWith('order_event_')) {
    return verifyEventRegistrationPaymentAction(orderId);
  }
  const res = await goFetch<any>(`/v1/payments/cashfree/verify/${encodeURIComponent(orderId)}`);
  if (!res.ok) return { success: false, error: res.error };
  const cfStatus = res.data?.order_status;
  const status = cfStatus === 'PAID' ? 'PAID' : cfStatus === 'ACTIVE' ? 'PENDING' : 'FAILED';
  return {
    success: true,
    status,
    amount: res.data?.order_amount,
    customerName: res.data?.customer_details?.customer_name,
    customerEmail: res.data?.customer_details?.customer_email,
    isMock: false,
  };
}

export async function resendDonationInvoiceAction(donationId: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/payments/donations/${encodeURIComponent(donationId)}/resend-invoice`,
    { method: 'POST' }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function createEventRegistrationOrderAction(data: {
  eventId: string;
  userId?: string;
  registrationData: any;
  originUrl: string;
}) {
  const res = await goFetch<any>('/v1/payments/event/order', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function verifyEventRegistrationPaymentAction(orderId: string) {
  const res = await goFetch<any>(`/v1/payments/event/verify/${encodeURIComponent(orderId)}`);
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function getGatewaySettingsAction() {
  const res = await goFetch<{ success: boolean; settings: any }>('/v1/payments/settings');
  if (!res.ok) {
    return {
      success: true,
      settings: {
        cashfree: { enabled: true, message: 'Secure Online Payments' },
        mlscPay: { enabled: false, message: 'Manual UPI / QR Transfer' },
      },
    };
  }
  return res.data;
}

export async function updateGatewaySettingsAction(settings: {
  cashfree: { enabled: boolean; message: string };
  mlscPay: { enabled: boolean; message: string };
}) {
  const res = await goFetch<{ success: boolean }>('/v1/admin/payments/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function initiateMLSCPaymentAction(data: InitiatePaymentData) {
  const res = await goFetch<any>('/v1/payments/mlsc/initiate', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function submitMLSCManualPaymentAction(data: {
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  purpose: string;
  utr: string;
  type: 'donation' | 'event';
  eventId?: string;
  registrationData?: any;
}) {
  const res = await goFetch<any>('/v1/payments/mlsc/manual', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function approveMLSCPaymentAction(orderId: string) {
  const res = await goFetch<any>(
    `/v1/admin/payments/mlsc/${encodeURIComponent(orderId)}/approve`,
    { method: 'POST' }
  );
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function rejectMLSCPaymentAction(orderId: string, reason: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/payments/mlsc/${encodeURIComponent(orderId)}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function verifyMLSCPaymentAction(orderId: string) {
  const res = await goFetch<any>(`/v1/payments/mlsc/verify/${encodeURIComponent(orderId)}`);
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}

export async function getMLSCPaymentsAction(
  email?: string
): Promise<{ success: boolean; payments: any[]; error?: string }> {
  const qs = email ? `?email=${encodeURIComponent(email)}` : '';
  const res = await goFetch<{ success: boolean; payments: any[] }>(`/v1/payments/mlsc${qs}`);
  if (!res.ok) return { success: false, payments: [], error: res.error };
  return { success: true, payments: res.data.payments || [] };
}

export async function refundMLSCPaymentAction(orderId: string) {
  const res = await goFetch<any>(
    `/v1/admin/payments/mlsc/${encodeURIComponent(orderId)}/refund`,
    { method: 'POST' }
  );
  if (!res.ok) return { success: false, error: res.error };
  return res.data;
}
