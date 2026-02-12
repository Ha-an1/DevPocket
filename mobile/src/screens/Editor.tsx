import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, Button, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

type EditorScreenProps = {
  route: RouteProp<RootStackParamList, 'Editor'>;
};

  // ... imports
  import WebSocketService from '../services/WebSocketService';

  export default function EditorScreen({ route }: EditorScreenProps) {
    const { deviceId, filePath } = route.params;
    const [code, setCode] = useState('Loading...');
    const [output, setOutput] = useState<string[]>([]);
    const [running, setRunning] = useState(false);
    const [connected, setConnected] = useState(false);
    const scrollViewRef = useRef<ScrollView>(null);

    useEffect(() => {
       // Subscribe to WS updates
       const unsubscribe = WebSocketService.addListener((data) => {
           if (data.type === 'OUTPUT') {
               setOutput(prev => [...prev, data.data]);
           } else if (data.type === 'RESULT') {
               setRunning(false);
               setOutput(prev => [...prev, `\n[Exited with code ${data.exitCode}]`]);
           } else if (data.type === 'FS_RESPONSE') {
               if (data.requestId === 'init-read') {
                   if (data.status === 'success') {
                       setCode(data.data);
                       setConnected(true);
                   } else {
                       setCode('Error loading file: ' + data.error);
                   }
               } else if (data.requestId === 'save-file') {
                   if (data.status === 'success') {
                       alert('File Saved');
                   } else {
                       alert('Error saving file: ' + data.error);
                   }
               }
           }
       });

       // Initial Load
       if (filePath) {
           WebSocketService.send({ 
               type: 'FS_READ', 
               path: filePath, 
               deviceId, 
               requestId: 'init-read' 
           });
       }

       return () => {
           unsubscribe();
       };
    }, []);

    const handleRun = () => {
       setOutput([]);
       setRunning(true);
       const executionId = Date.now().toString();
       
       WebSocketService.send({
           type: 'EXECUTE',
           deviceId,
           code,
           executionId
       });
    };

    const handleSave = () => {
       const requestId = 'save-file';
       WebSocketService.send({
           type: 'FS_WRITE',
           path: filePath,
           content: code,
           deviceId,
           requestId
       });
    };
    
    // ... render ...

  // Theme Colors
  const COLORS = {
      bg: '#09090b',
      card: '#18181b',
      text: '#fafafa',
      textDim: '#a1a1aa',
      primary: '#7C3AED',
      success: '#10b981',
      border: '#27272a',
      input: '#27272a'
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      
      {/* Toolbar */}
      <View style={styles.toolbar}>
          <Text style={styles.fileName}>{filePath ? filePath.split('/').pop() : 'New File'}</Text>
          <View style={styles.toolbarActions}>
              <View style={styles.statusBadge}>
                  <View style={[styles.statusDot, { backgroundColor: connected ? COLORS.success : COLORS.textDim }]} />
                  <Text style={styles.statusText}>{connected ? 'Online' : 'Loading...'}</Text>
              </View>
          </View>
      </View>

      {/* Editor Area */}
      <View style={styles.editorContainer}>
        <TextInput
            style={styles.editor}
            multiline
            value={code}
            onChangeText={setCode}
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor={COLORS.textDim}
        />
      </View>
      
      {/* Action Bar */}
      <View style={styles.actionBar}>
          <TouchableOpacity 
            style={[styles.runBtn, running && styles.disabledBtn]} 
            onPress={handleRun}
            disabled={running}
          >
              <Text style={styles.runBtnText}>{running ? "Running..." : "▶ Run"}</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>💾 Save</Text>
          </TouchableOpacity>
      </View>
      
      {/* Output Console */}
      <View style={styles.outputContainer}>
        <View style={styles.outputHeaderRow}>
            <Text style={styles.outputHeader}>Terminal Output</Text>
            <TouchableOpacity onPress={() => setOutput([])}>
                <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
        </View>
        <ScrollView 
            ref={scrollViewRef}
            style={styles.terminal}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
            <Text style={styles.terminalText}>{output.join('')}</Text>
        </ScrollView>
      </View>

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#09090b' },
  
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderColor: '#27272a', backgroundColor: '#09090b' },
  fileName: { color: '#fafafa', fontSize: 16, fontWeight: 'bold' },
  toolbarActions: { flexDirection: 'row', alignItems: 'center' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#27272a', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  statusText: { color: '#a1a1aa', fontSize: 10, fontWeight: '600' },

  editorContainer: { flex: 1, backgroundColor: '#18181b', margin: 10, borderRadius: 8, borderWidth: 1, borderColor: '#27272a' },
  editor: { flex: 1, padding: 15, fontFamily: 'monospace', fontSize: 14, textAlignVertical: 'top', color: '#fafafa' },
  
  actionBar: { flexDirection: 'row', paddingHorizontal: 10, marginBottom: 10 },
  runBtn: { flex: 1, backgroundColor: '#7C3AED', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginRight: 10 },
  runBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  saveBtn: { flex: 0.4, backgroundColor: '#27272a', paddingVertical: 12, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#3f3f46' },
  saveBtnText: { color: '#fafafa', fontWeight: '600', fontSize: 14 },
  disabledBtn: { opacity: 0.5 },
  
  outputContainer: { height: 200, backgroundColor: '#09090b', borderTopWidth: 1, borderColor: '#27272a' },
  outputHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 10, backgroundColor: '#18181b' },
  outputHeader: { color: '#a1a1aa', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase' },
  clearText: { color: '#a1a1aa', fontSize: 12 },
  terminal: { flex: 1, padding: 10 },
  terminalText: { color: '#10b981', fontFamily: 'monospace', fontSize: 12 },
});
