const HAN_PATTERN = /\p{Script=Han}/u;

/**
 * 从输入框的完整值中取出本次新输入的汉字。
 * 已有字格获得焦点时会把旧值保留在输入框里，新输入通常追加在旧值之后，
 * 因而需要先剥离旧值，避免把原字重复铺进下一格。
 */
export function getInsertedHanCharacters(rawValue: string, previousValue: string): string[] {
  let inserted = rawValue;
  if (!previousValue) {
    inserted = rawValue;
  } else if (rawValue === previousValue) {
    inserted = '';
  } else if (rawValue.startsWith(previousValue)) {
    inserted = rawValue.slice(previousValue.length);
  }
  return Array.from(inserted).filter((char) => HAN_PATTERN.test(char));
}
