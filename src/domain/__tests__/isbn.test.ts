import { cleanIsbn, detectIsbn, isbn10to13, isbn13to10, isbnVariants, isValidIsbn10, isValidIsbn13 } from '../isbn';

describe('isbn', () => {
  it('validates ISBN-10 incl. X check digit', () => {
    expect(isValidIsbn10('3596294312')).toBe(true);
    expect(isValidIsbn10('080442957X')).toBe(true);
    expect(isValidIsbn10('3596294313')).toBe(false);
  });
  it('validates ISBN-13', () => {
    expect(isValidIsbn13('9783596294312')).toBe(true);
    expect(isValidIsbn13('9783596294313')).toBe(false);
  });
  it('converts between 10 and 13', () => {
    expect(isbn10to13('3596294312')).toBe('9783596294312');
    expect(isbn13to10('9783596294312')).toBe('3596294312');
    expect(isbn13to10('9791234567896')).toBeNull();
  });
  it('detects ISBN queries with hyphens and spaces', () => {
    expect(detectIsbn('978-3-596-29431-2')).toBe('9783596294312');
    expect(detectIsbn(' 3 596 29431 2 ')).toBe('3596294312');
    expect(detectIsbn('Der Zauberberg')).toBeNull();
    expect(detectIsbn('1234567890')).toBeNull();
  });
  it('builds variants for duplicate checks', () => {
    expect(isbnVariants('3-596-29431-2').sort()).toEqual(['3596294312', '9783596294312']);
    expect(isbnVariants(null)).toEqual([]);
    expect(cleanIsbn('080-442957x')).toBe('080442957X');
  });
});
