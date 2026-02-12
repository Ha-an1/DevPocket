import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Button, TextInput } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import WebSocketService from '../services/WebSocketService';

const generateId = () => Math.random().toString(36).substr(2, 9);

type FileExplorerScreenProps = {
  navigation: StackNavigationProp<RootStackParamList, 'FileExplorer'>;
  route: RouteProp<RootStackParamList, 'FileExplorer'>;
};

type FileItem = {
    name: string;
    isDirectory: boolean;
    size: number;
};

export default function FileExplorerScreen({ navigation, route }: FileExplorerScreenProps) {
    const { deviceId, path: initialPath } = route.params;
    const [currentPath, setCurrentPath] = useState(initialPath || './');
    const [files, setFiles] = useState<FileItem[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const unsubscribe = WebSocketService.addListener((data) => {
            if (data.type === 'FS_RESPONSE' && data.status === 'success') {
                if (Array.isArray(data.data)) {
                    // It's a LIST response
                    setFiles(data.data);
                    setLoading(false);
                }
            } else if (data.type === 'FS_RESPONSE' && data.status === 'error') {
                 Alert.alert('Error', data.error);
                 setLoading(false);
            }
        });

        fetchFiles(currentPath);

        return () => unsubscribe();
    }, [currentPath]);

    const fetchFiles = (path: string) => {
        setLoading(true);
        WebSocketService.send({
            type: 'FS_LIST',
            path,
            deviceId,
            requestId: generateId()
        });
    };

    const handleItemPress = (item: FileItem) => {
        if (item.isDirectory) {
            const newPath = currentPath === './' ? item.name : `${currentPath}/${item.name}`;
            setCurrentPath(newPath);
        } else {
            // Open Editor
            navigation.navigate('Editor', { 
                deviceId, 
                username: 'user', // TOOD: get from context
                backendUrl: '', // Deprecated in favor of WS Service
                filePath: currentPath === './' ? item.name : `${currentPath}/${item.name}`
            });
        }
    };

    const [modalVisible, setModalVisible] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const [modalType, setModalType] = useState<'rename' | 'create_file' | 'create_folder' | null>(null);
    const [selectedItem, setSelectedItem] = useState<FileItem | null>(null);

    const handleBack = () => {
        if (currentPath === './') {
            navigation.goBack();
        } else {
            // Simple string manipulation for parent
            const parts = currentPath.split('/');
            parts.pop();
            const parent = parts.length === 0 ? './' : parts.join('/');
            setCurrentPath(parent || './');
        }
    };

    const handleLongPress = (item: FileItem) => {
        Alert.alert(
            item.name,
            'Choose an action',
            [
                { text: 'Cancel', style: 'cancel' },
                { 
                    text: 'Rename', 
                    onPress: () => {
                        setSelectedItem(item);
                        setInputValue(item.name);
                        setModalType('rename');
                        setModalVisible(true);
                    }
                },
                { 
                    text: 'Delete', 
                    style: 'destructive', 
                    onPress: () => confirmDelete(item)
                }
            ]
        );
    };

    const confirmDelete = (item: FileItem) => {
        Alert.alert('Confirm Delete', `Are you sure you want to delete ${item.name}?`, [
            { text: 'Cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => {
                WebSocketService.send({
                    type: 'FS_DELETE',
                    path: currentPath === './' ? item.name : `${currentPath}/${item.name}`,
                    deviceId,
                    requestId: generateId()
                });
                setTimeout(() => fetchFiles(currentPath), 500);
            }}
        ]);
    };

    const handleAdd = () => {
        Alert.alert('New Item', 'Create a File or Folder?', [
            { text: 'Cancel' },
            { text: 'File', onPress: () => {
                setModalType('create_file');
                setInputValue('');
                setModalVisible(true);
            }},
            { text: 'Folder', onPress: () => {
                setModalType('create_folder');
                setInputValue('');
                setModalVisible(true);
            }}
        ]);
    };

    const handleSubmit = () => {
        if (!inputValue.trim()) return;
        
        let requestId = generateId();

        if (modalType === 'rename' && selectedItem) {
             const oldPath = currentPath === './' ? selectedItem.name : `${currentPath}/${selectedItem.name}`;
             const parent = currentPath === './' ? '' : currentPath + '/';
             const newPath = parent + inputValue;

             WebSocketService.send({
                type: 'FS_RENAME',
                path: oldPath,
                newPath,
                deviceId,
                requestId
             });
        } else if (modalType === 'create_file' || modalType === 'create_folder') {
             const parent = currentPath === './' ? '' : currentPath + '/';
             const newPath = parent + inputValue;
             const isDirectory = modalType === 'create_folder';

             WebSocketService.send({
                type: 'FS_CREATE',
                path: newPath,
                isDirectory,
                deviceId,
                requestId
             });
        }

        setModalVisible(false);
        setInputValue('');
        setTimeout(() => fetchFiles(currentPath), 500);
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Button title="Back" onPress={handleBack} />
                <Text style={styles.path} numberOfLines={1}>{currentPath}</Text>
                <View style={{flexDirection: 'row', gap: 10}}>
                    <TouchableOpacity onPress={() => navigation.navigate('Terminal', { deviceId, backendUrl: '', username: 'user' })} style={styles.iconBtn}>
                        <Text style={styles.iconBtnText}>{'_>'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleAdd} style={styles.addBtn}>
                        <Text style={styles.addBtnText}>+</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {loading ? <ActivityIndicator size="large" color="#7C3AED" /> : (
                <FlatList
                    data={files.sort((a,b) => (a.isDirectory === b.isDirectory ? 0 : a.isDirectory ? -1 : 1))}
                    keyExtractor={item => item.name}
                    renderItem={({ item }) => (
                        <TouchableOpacity 
                            style={styles.item} 
                            onPress={() => handleItemPress(item)}
                            onLongPress={() => handleLongPress(item)}
                        >
                            <Text style={styles.icon}>{item.isDirectory ? '📁' : '📄'}</Text>
                            <Text style={styles.name}>{item.name}</Text>
                        </TouchableOpacity>
                    )}
                />
            )}

            {/* Input Modal */}
            {modalVisible && (
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {modalType === 'rename' ? 'Rename Item' : modalType === 'create_file' ? 'New File' : 'New Folder'}
                        </Text>
                        <TextInput 
                            style={styles.input}
                            value={inputValue}
                            onChangeText={setInputValue}
                            placeholder="Enter name..."
                            placeholderTextColor="#52525b"
                            autoFocus
                        />
                        <View style={styles.modalButtons}>
                            <Button title="Cancel" onPress={() => setModalVisible(false)} color="#ef4444" />
                            <Button title="OK" onPress={handleSubmit} color="#7C3AED" />
                        </View>
                    </View>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, paddingTop: 40, backgroundColor: '#09090b' },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, justifyContent: 'space-between' },
    path: { flex: 1, textAlign: 'center', fontWeight: 'bold', color: '#a1a1aa', marginHorizontal: 10 },
    
    addBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#27272a', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3f3f46' },
    addBtnText: { color: '#fafafa', fontSize: 20, lineHeight: 22 },
    iconBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#27272a', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3f3f46', marginRight: 8 },
    iconBtnText: { color: '#fafafa', fontSize: 14, fontWeight: 'bold' },

    item: { flexDirection: 'row', padding: 15, borderBottomWidth: 1, borderColor: '#27272a', alignItems: 'center', backgroundColor: '#18181b', marginBottom: 2, borderRadius: 4 },
    icon: { marginRight: 15, fontSize: 20 },
    name: { fontSize: 16, color: '#fafafa' },

    modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#18181b', borderRadius: 12, padding: 20, width: '100%', borderWidth: 1, borderColor: '#27272a' },
    modalTitle: { color: '#fafafa', fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
    input: { backgroundColor: '#09090b', color: '#fafafa', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#3f3f46', marginBottom: 20 },
    modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }
});
