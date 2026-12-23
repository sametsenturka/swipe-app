/* swipe orders — what the services app, the swipe home and the seller and courier panels must say the same about an order.
 * Only for the services where a store and a courier move an order on; market and rides are timed in the page. */
const ORDERS = (() => {
  /* step on the customer's page for accepted, ready, picked_up, delivered; placed is 0 */
  const FLOW = {
    food: {name: 'Food', steps: [1, 1, 2, 3]}, express: {name: 'Express', steps: [0, 1, 2, 3]},
    water: {name: 'Water', steps: [0, 0, 1, 2]}, flowers: {name: 'Flowers', steps: [1, 1, 2, 3]}};
  const flow = svc => Object.hasOwn(FLOW, svc) ? FLOW[svc] : null;
  const ENDED = ['delivered', 'rejected', 'undelivered', 'cancelled'];

  /* delivery times: the hours the app offers. An order keeps only the day and the first hour ("1-10"); elsewhere a slot is one hour. */
  const HOURS = {water: [[10, 12], [12, 15], [15, 18], [18, 21]], flowers: [[10, 14], [14, 18], [18, 21]]};
  const until = (svc, h) => ((Object.hasOwn(HOURS, svc) ? HOURS[svc] : []).find(s => s[0] === h) || [h, h + 1])[1];
  const day = t => Math.floor((t + 3 * 3600e3) / 864e5); // Istanbul days
  /** "tomorrow 10:00–12:00", or null when it is no such slot. The day counts from the day of the order, so a day later it is "today". */
  const when = (svc, placed, sched, now) => {
    const m = /^(\d{1,2})-(\d{1,2})$/.exec(sched || ''); if (!m) return null;
    const on = day(placed) + +m[1], off = on - day(now);
    const d = off === 0 ? 'today' : off === 1 ? 'tomorrow' : off === -1 ? 'yesterday' : new Date(on * 864e5).toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC'});
    return `${d} ${m[2]}:00–${until(svc, +m[2])}:00`;
  };

  return {
    HOURS, when, day, name: svc => flow(svc)?.name || '', has: svc => !!flow(svc),
    ended: status => ENDED.includes(status),
    /** Ended without the order arriving, by the store or the courier. */
    failed: status => status === 'rejected' || status === 'undelivered',
    failedHead: status => status === 'rejected' ? 'Rejected' : 'Not delivered',
    /** Where the order is on the customer's page, -1 when it is on none of the steps. */
    step: (svc, mode, status) => status === 'placed' ? 0 : mode === 'pickup' && status === 'ready' ? 2 : flow(svc)?.steps[['accepted', 'ready', 'picked_up', 'delivered'].indexOf(status)] ?? -1,
    /** Why the courier could not deliver. */
    WHY: {nobody_home: 'Nobody was home', no_id: 'No ID was shown', wrong_address: 'The address was wrong'},
    /** One note per order: the id is the order's own, so another tab, a reload or the other page can not repeat it. */
    failedNote: (o, status) => ({id: (status === 'rejected' ? 'rej-' : 'und-') + o.id, t: `${flow(o.svc).name}: order ${status === 'rejected' ? 'rejected' : 'not delivered'}`,
      d: `${o.title} · see why and where your money is`, go: 'track/' + o.id, read: false}),
  };
})();
