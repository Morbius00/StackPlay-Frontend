/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * The full logos of the companies the incidents are named after, from public/brands, with dark
 * lettering turned white for the dark page. Made-up companies have none and keep their name.
 * Logos belong to their owners, and the incidents are made-up practice scenarios.
 */

/** Heights differ so that the lettering looks the same size from one logo to the next. */
export const LOGOS: Record<string, { src: string; height: number }> = {
  Zomato: { src: '/brands/zomato.svg', height: 21 },
  Swiggy: { src: '/brands/swiggy.svg', height: 30 },
  BookMyShow: { src: '/brands/bookmyshow.png', height: 29 },
  Razorpay: { src: '/brands/razorpay.svg', height: 27 },
  Paytm: { src: '/brands/paytm.svg', height: 24 },
  PhonePe: { src: '/brands/phonepe.svg', height: 30 },
  Uber: { src: '/brands/uber.svg', height: 23 },
  Netflix: { src: '/brands/netflix.svg', height: 23 },
  Flipkart: { src: '/brands/flipkart.svg', height: 31 },
  Zerodha: { src: '/brands/zerodha.svg', height: 19 },
};
