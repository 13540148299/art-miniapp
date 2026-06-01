import { formatPrice } from './cart'
import { payOrder, type Order } from './orders'

const PAYMENT_CANCELLED_CODE = 'PAYMENT_CANCELLED'

export class PaymentCancelledError extends Error {
  code = PAYMENT_CANCELLED_CODE

  constructor() {
    super('用户取消支付')
  }
}

function showPaymentConfirm(order: Order) {
  return new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '确认支付',
      content: `订单 ${order.order_no}\n应付金额 ${formatPrice(order.total_amount)}`,
      confirmText: '立即支付',
      cancelText: '稍后支付',
      success: (result) => {
        resolve(Boolean(result.confirm))
      },
      fail: () => {
        resolve(false)
      },
    })
  })
}

export function isPaymentCancelledError(error: unknown) {
  return error instanceof PaymentCancelledError || (error as { code?: string })?.code === PAYMENT_CANCELLED_CODE
}

export async function submitOrderPayment(order: Order) {
  const confirmed = await showPaymentConfirm(order)
  if (!confirmed) {
    throw new PaymentCancelledError()
  }

  // 当前后端提供本地演示支付确认接口，真实微信支付接入后可在这里替换为 requestPayment + 回调查询。
  return payOrder(order.id)
}
