import { SETTINGS } from '@/constants/settingDefinitions';
import { MONTH_REPORT_DISMISSED_MONTH_SETTING_TYPE } from '@/constants/settings';

describe('monthReportDismissedMonth setting', () => {
  it('stores one plain month key, empty by default', () => {
    const setting = SETTINGS.monthReportDismissedMonth;
    expect(setting.type).toBe('month_report_dismissed_month');
    expect(setting.type).toBe(MONTH_REPORT_DISMISSED_MONTH_SETTING_TYPE);
    expect(setting.defaultValue).toBe('');
    expect(setting.parse(setting.serialize('2026-11'))).toBe('2026-11');
    expect(setting.parse(setting.defaultValue)).toBe('');
  });
});
