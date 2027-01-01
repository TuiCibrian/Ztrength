import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

export default {
  toVersion: 52,
  steps: [
    addColumns({
      table: 'exercises',
      columns: [{ name: 'tracking_type', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'workout_log_sets',
      columns: [
        { name: 'duration_s', type: 'number', isOptional: true },
        { name: 'distance_m', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'workout_template_sets',
      columns: [
        { name: 'target_duration_s', type: 'number', isOptional: true },
        { name: 'target_distance_m', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'workout_logs',
      columns: [
        { name: 'paused_at', type: 'number', isOptional: true },
        { name: 'paused_ms', type: 'number', isOptional: true },
      ],
    }),
  ],
};
