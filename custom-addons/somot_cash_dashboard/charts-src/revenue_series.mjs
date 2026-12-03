// Missing observations stay null; explicit recorded zero remains a real zero.
export function revenueSeries(days){return days.map(d=>({...d,in_amount:d.has_data===false||!Number.isFinite(d.in_amount)||(d.has_data===undefined&&d.in_amount===0)?null:d.in_amount}));}
