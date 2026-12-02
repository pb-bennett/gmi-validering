// Shared Norwegian count wording (D11): singular for exactly 1, plural otherwise, never «(r)» or «(er)».
// «n av m» agrees with m, so pass m: `${n} av ${plural(m, 'bilde', 'bilder')}`.
export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
