import {
  Button,
  Composer,
  Conversation,
  Icon,
  Message,
  THEME_CLASS,
  UI_PACKAGE,
  themeClassNames,
  type ButtonProps,
  type ComposerProps,
  type ConversationProps,
  type IconName,
  type MessageProps,
} from '@convui/ui'
import { describe, expect, test } from 'vitest'

describe('@convui/ui public types and exports', () => {
  test('package constants', () => {
    expect(UI_PACKAGE).toBe('@convui/ui')
    expect(THEME_CLASS).toBe('convui-theme')
    expect(themeClassNames('dark')).toContain('convui-theme--dark')
  })

  test('components are defined', () => {
    expect(Conversation).toBeTruthy()
    expect(Message).toBeTruthy()
    expect(Composer).toBeTruthy()
    expect(Button).toBeTruthy()
    expect(Icon).toBeTruthy()
  })

  test('prop type fixtures assign correctly', () => {
    const conversation: ConversationProps = { theme: 'default' }
    const message: MessageProps = {
      message: {
        id: 'msg_1',
        role: 'assistant',
        protocolVersion: 1,
        blocks: [],
      },
      showRole: true,
    }
    const composer: ComposerProps = { disabled: false, placeholder: 'Ask…' }
    const button: ButtonProps = { variant: 'primary', size: 'md' }
    const icon: IconName = 'send'

    expect(conversation.theme).toBe('default')
    expect(message.message.id).toBe('msg_1')
    expect(composer.placeholder).toBe('Ask…')
    expect(button.variant).toBe('primary')
    expect(icon).toBe('send')
  })
})
