'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Mic, MicOff } from 'lucide-react'

interface VoiceSearchProps {
  onResult: (transcript: string) => void
}

export function VoiceSearch({ onResult }: VoiceSearchProps) {
  const [isListening, setIsListening] = useState(false)
  const [supported, setSupported] = useState(true)
  const recognitionRef = useRef<SpeechRecognition | null>(null)

  useEffect(() => {
    const SpeechRecognitionConstructor =
      window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognitionConstructor) {
      setSupported(false)
      return
    }

    const recognition = new SpeechRecognitionConstructor()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const current = event.results[event.results.length - 1]
      const text = current[0].transcript

      if (current.isFinal) {
        onResult(text)
        setIsListening(false)
      }
    }

    recognition.onerror = () => {
      setIsListening(false)
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognitionRef.current = recognition
  }, [onResult])

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) return

    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      try {
        recognitionRef.current.start()
        setIsListening(true)
      } catch {
        setIsListening(false)
      }
    }
  }, [isListening])

  if (!supported) return null

  return (
    <button
      onClick={toggleListening}
      className={`p-1.5 transition-colors ${
        isListening ? 'text-error' : 'text-white/30 hover:text-primary'
      }`}
      aria-label={isListening ? 'Listening...' : 'Voice search'}
      title={isListening ? 'Listening...' : 'Search by voice'}
    >
      {isListening ? (
        <span className="relative flex items-center justify-center">
          <MicOff className="w-4 h-4" />
          <span className="absolute inset-0 animate-ping rounded-full bg-error/30" />
        </span>
      ) : (
        <Mic className="w-4 h-4" />
      )}
    </button>
  )
}

export default VoiceSearch
