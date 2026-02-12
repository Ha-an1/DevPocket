import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, Button } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import WebSocketService from '../services/WebSocketService';

type TerminalScreenProps = {
  navigation: StackNavigationProp<RootStackParamList, 'Terminal'>;
  route: RouteProp<RootStackParamList, 'Terminal'>;
};

export default function TerminalScreen({ route }: TerminalScreenProps) {
  const { deviceId, backendUrl: _backendUrl, username } = route.params;
  const [output, setOutput] = useState<string[]>(['Connecting to terminal...']);
  const [input, setInput] = useState('');
  // const [ws, setWs] = useState<WebSocket | null>(null); // Removed local state
  const scrollViewRef = useRef<ScrollView>(null);
  const executionId = useRef<string>(Date.now().toString());

  useEffect(() => {
    const init = async () => {
        try {
            await WebSocketService.connect();
            setOutput(prev => [...prev, '\nConnected.']);
            
            // Allow a small delay for Auth to complete if it was a fresh connection
            // WebSocketService handles sending Auth on open, but if we just awaited connect(), it might be open but not authed yet?
            // actually WebSocketService sends Auth immediately on open.
            // But if it was ALREADY open, it returns immediately.
            // It should be fine.
            
            setTimeout(() => {
                WebSocketService.send({
                    type: 'TERM_INIT',
                    executionId: executionId.current,
                    deviceId,
                    cols: 80,
                    rows: 24
                });
            }, 500); 

        } catch (e) {
            setOutput(prev => [...prev, '\nConnection Failed.']);
        }
    };

    init();

    const unsubscribe = WebSocketService.addListener((data) => {
        if (data.type === 'TERM_OUTPUT' && data.executionId === executionId.current) {
            const text = data.data; 
            setOutput(prev => {
                const newOutput = [...prev, text];
                if (newOutput.length > 500) return newOutput.slice(-500);
                return newOutput;
            });
        }
        if (data.type === 'TERM_EXIT' && data.executionId === executionId.current) {
            setOutput(prev => [...prev, `\n[Process exited with code ${data.exitCode}]`]);
        }
        if (data.type === 'TERM_ERROR' && data.executionId === executionId.current) {
            setOutput(prev => [...prev, `\n[Error] ${data.error}`]);
        }
    });

    return () => {
        WebSocketService.send({
            type: 'TERM_KILL',
            executionId: executionId.current,
            deviceId
        });
        unsubscribe();
    };
  }, []);

  const handleSend = () => {
      // Echo input locally? PTY usually echoes back.
      WebSocketService.send({
          type: 'TERM_INPUT',
          executionId: executionId.current,
          deviceId,
          data: input + '\r' // Enter key
      });
      setInput('');
  };

  // Theme Colors
  const COLORS = {
      bg: '#09090b',
      text: '#fafafa',
      inputBg: '#27272a',
      prompt: '#10b981'
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <ScrollView 
        ref={scrollViewRef}
        style={styles.terminal}
        contentContainerStyle={styles.content}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        <Text style={styles.text}>{output.join('')}</Text>
        {/* Cursor simulation could go here */}
      </ScrollView>
      
      <View style={styles.inputContainer}>
          <Text style={styles.prompt}>$</Text>
          <TextInput 
              style={styles.input}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={handleSend}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              placeholder="_"
              placeholderTextColor="#52525b"
          />
          <Button title="Send" color={COLORS.prompt} onPress={handleSend} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#09090b' },
  terminal: { flex: 1, padding: 15 },
  content: { paddingBottom: 20 },
  text: { color: '#fafafa', fontFamily: 'monospace', fontSize: 13, lineHeight: 20 },
  inputContainer: { flexDirection: 'row', padding: 10, backgroundColor: '#18181b', alignItems: 'center', borderTopWidth: 1, borderColor: '#27272a' },
  prompt: { color: '#10b981', marginRight: 10, fontFamily: 'monospace', fontWeight: 'bold', fontSize: 16 },
  input: { flex: 1, color: '#fafafa', fontFamily: 'monospace', fontSize: 14, height: 40 },
});
