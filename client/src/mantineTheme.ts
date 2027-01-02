import { ActionIcon, Button, Drawer, Modal, Pagination, PasswordInput, Select, Table, TextInput, Textarea, createTheme } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'indemnity',
  primaryShade: { light: 5, dark: 5 },
  autoContrast: true,
  cursorType: 'pointer',
  fontFamily: "'Google Sans Flex', 'IBM Plex Sans Arabic', 'Segoe UI', system-ui, -apple-system, sans-serif",
  fontFamilyMonospace: "'Google Sans Code', ui-monospace, 'SFMono-Regular', Menlo, monospace",
  headings: {
    fontFamily: "'Google Sans Flex', 'IBM Plex Sans Arabic', 'Segoe UI', system-ui, sans-serif",
    fontWeight: '500'
  },
  colors: {
    indemnity: [
      '#FFF2EC',
      '#FFE1D4',
      '#FFC4AA',
      '#FFA07A',
      '#FF7D4C',
      '#FF5A1F',
      '#E84A10',
      '#C33B08',
      '#992D07',
      '#742106'
    ],
    dark: [
      '#FFFFFF',
      '#E2E2E2',
      '#C7C7C7',
      '#A8A8A8',
      '#7D7D7D',
      '#565656',
      '#2E2E2E',
      '#151515',
      '#0A0A0A',
      '#000000'
    ],
    orange: [
      '#FFF2EC',
      '#FFE1D4',
      '#FFC4AA',
      '#FFA07A',
      '#FF7D4C',
      '#FF5A1F',
      '#E84A10',
      '#C33B08',
      '#992D07',
      '#742106'
    ],
    red: [
      '#FFF2EC',
      '#FFE1D4',
      '#FFC4AA',
      '#FFA07A',
      '#FF7D4C',
      '#FF5A1F',
      '#E84A10',
      '#C33B08',
      '#992D07',
      '#742106'
    ]
  },
  black: '#000000',
  white: '#FFFFFF',
  components: {
    Button: Button.extend({
      defaultProps: { radius: 'xl' }
    }),
    ActionIcon: ActionIcon.extend({
      defaultProps: { radius: 'xl' }
    }),
    TextInput: TextInput.extend({
      defaultProps: { radius: 'md', size: 'md' }
    }),
    PasswordInput: PasswordInput.extend({
      defaultProps: { radius: 'md', size: 'md' }
    }),
    Textarea: Textarea.extend({
      defaultProps: { radius: 'md', size: 'md' }
    }),
    Select: Select.extend({
      defaultProps: { radius: 'md', size: 'md', comboboxProps: { withinPortal: true } }
    }),
    Modal: Modal.extend({
      defaultProps: { radius: 'lg', centered: true, overlayProps: { backgroundOpacity: 0.55, blur: 4 } }
    }),
    Drawer: Drawer.extend({
      defaultProps: { radius: 0, overlayProps: { backgroundOpacity: 0.55, blur: 4 } }
    }),
    Pagination: Pagination.extend({
      defaultProps: { radius: 'xl' }
    }),
    Table: Table.extend({
      defaultProps: { highlightOnHover: true, verticalSpacing: 'md', horizontalSpacing: 'md' }
    })
  }
});
