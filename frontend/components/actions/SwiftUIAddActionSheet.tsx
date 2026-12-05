import React, { useState, useEffect } from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ScrollView,
    Platform,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useTheme } from '@/context/ThemeContext';
import { HeaderCircleButton } from '@/components/ui/HeaderCircleButton';
import { FormaBlue } from '@/constants/theme';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { PlatformContextMenu } from '@/components/ui/PlatformContextMenu';
import { SearchablePicker } from '@/components/ui/SearchablePicker';
import { LiquidDatePicker } from '@/components/ui/LiquidDatePicker';
import { MultiSearchablePicker } from '@/components/ui/MultiSearchablePicker';
import { Action, TaskAttachment, Project } from '@/constants/MockData';
import { getProjects } from '@/lib/api/projects';
import { getProfiles, createActionApi, uploadTaskAttachment, getDepartments } from '@/lib/api/tasks';
import { useUserContext } from '@/context/UserProvider';
import { useTenantContext } from '@/context/TenantContext';

export interface SwiftUIAddActionSheetProps {
    isOpened: boolean;
    onClose: () => void;
    onSave: (action: Action) => void;
    defaultProjectId?: string;
    isEmbedded?: boolean;
}

const ACTION_TYPES = [
    { id: 'review', label: 'Review' },
    { id: 'approval', label: 'Approval' },
    { id: 'revision', label: 'Revision' },
    { id: 'dispute', label: 'Dispute' },
    { id: 'confirmation', label: 'Confirmation' }
] as const;

export const SwiftUIAddActionSheet: React.FC<SwiftUIAddActionSheetProps> = ({
    isOpened,
    onClose,
    onSave,
    defaultProjectId,
    isEmbedded = false,
}) => {
    const { resolvedTheme } = useTheme();
    const isDark = resolvedTheme === 'dark';
    const { profile, isAuthenticated } = useUserContext();
    const { activeTenant, activeWorkspace } = useTenantContext();
    
    const textColor = isDark ? '#FFFFFF' : '#1C1C1E';
    const subtextColor = isDark ? '#A1A1A6' : '#8E8E93';
    const placeholderColor = isDark ? '#8E8E93' : '#8E8E93';
    const fieldBg = isDark ? 'rgba(255, 255, 255, 0.06)' : '#FFFFFF';
    const fieldBorderColor = isDark ? 'rgba(255, 255, 255, 0.15)' : 'transparent';
    const fieldBorderWidth = isDark ? 1 : 0;
    const formaColor = FormaBlue[400];
    const formaTintBg = isDark ? 'rgba(10, 132, 255, 0.15)' : 'rgba(10, 132, 255, 0.1)';
    const formaTintBorder = isDark ? 'rgba(10, 132, 255, 0.3)' : 'rgba(10, 132, 255, 0.25)';

    const isWeb = Platform.OS === 'web';
    const isAdidayaTenant = !!activeTenant && (
        (activeTenant.name || '').toLowerCase().includes('adidaya') ||
        (activeTenant.slug || '').toLowerCase().includes('adidaya') ||
        (activeTenant.company_code || '').toLowerCase().includes('adidaya') ||
        (activeTenant.branding_name || '').toLowerCase().includes('adidaya')
    );

    // Data lists from Supabase
    const [projects, setProjects] = useState<Project[]>([]);
    const [departments, setDepartments] = useState<Array<{ id: string; name: string; code: string }>>([]);
    const [profiles, setProfiles] = useState<Array<{ id: string; name: string; avatar?: string }>>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Form fields
    const [title, setTitle] = useState('');
    const [projectId, setProjectId] = useState('');
    const [projectTitle, setProjectTitle] = useState('');
    const [projectCode, setProjectCode] = useState('');
    const [actionType, setActionType] = useState<typeof ACTION_TYPES[number]['id']>('review');
    const [priority, setPriority] = useState<Action['priority']>('medium');
    const [dueDate, setDueDate] = useState('');
    const [dueTime, setDueTime] = useState('14:00');
    const [description, setDescription] = useState('');
    const [selectedReviewers, setSelectedReviewers] = useState<Array<{ id: string; name: string; avatar?: string }>>([]);
    const [moduleTarget, setModuleTarget] = useState<'none' | Action['module']>('none');
    
    // Attachments
    const [attachments, setAttachments] = useState<Array<TaskAttachment & { source?: 'link' }>>([]);
    const [linkInput, setLinkInput] = useState('');
    const [showLinkInput, setShowLinkInput] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    // Pickers visibility
    const [isProjectPickerVisible, setIsProjectPickerVisible] = useState(false);
    const [isReviewersPickerVisible, setIsReviewersPickerVisible] = useState(false);
    const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);

    // Load data from Supabase
    useEffect(() => {
        if (!isOpened || !isAuthenticated) return;
        let active = true;
        const currentTenantId = activeTenant?.id;
        setIsLoading(true);
        Promise.all([
            getProjects(activeWorkspace?.id),
            getDepartments(),
            getProfiles(currentTenantId)
        ]).then(([projs, depts, profs]) => {
            if (!active) return;
            setProjects(projs);
            setDepartments(depts);
            setProfiles(profs);
            const project = projs.find(item => item.id === defaultProjectId)
                ?? projs[0];
            if (project) {
                setProjectId(project.id);
                setProjectTitle(project.title);
                setProjectCode(project.code);
            }
            setIsLoading(false);
        }).catch(err => {
            console.error('Failed to load add action setup data:', err);
            if (active) setIsLoading(false);
        });

        // Reset form
        setTitle('');
        setProjects([]);
        setDepartments([]);
        setProfiles([]);
        setProjectId('');
        setProjectTitle('');
        setProjectCode('');
        setActionType('review');
        setPriority('medium');
        setDueDate('');
        setDueTime('14:00');
        setDescription('');
        setSelectedReviewers([]);
        setModuleTarget('none');
        setAttachments([]);
        setLinkInput('');
        setShowLinkInput(false);
        return () => { active = false; };
    }, [isOpened, isAuthenticated, activeTenant?.id, activeWorkspace?.id, defaultProjectId]);

    // Attachments Handling
    const handlePickFile = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true
            });
            
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                setIsUploading(true);
                
                let base64 = '';
                if (Platform.OS === 'web') {
                    if (asset.file) {
                        base64 = await new Promise<string>((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () => {
                                const res = reader.result as string;
                                resolve(res.split(',')[1] || '');
                            };
                            reader.onerror = reject;
                            reader.readAsDataURL(asset.file as any);
                        });
                    } else if (asset.uri) {
                        const response = await fetch(asset.uri);
                        const blob = await response.blob();
                        base64 = await new Promise<string>((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () => {
                                const res = reader.result as string;
                                resolve(res.split(',')[1] || '');
                            };
                            reader.onerror = reject;
                            reader.readAsDataURL(blob);
                        });
                    }
                } else {
                    base64 = await FileSystem.readAsStringAsync(asset.uri, {
                        encoding: FileSystem.EncodingType.Base64
                    });
                }
                
                const ext = asset.name.split('.').pop() || 'dat';
                const mimeType = asset.mimeType || 'application/octet-stream';
                
                const uploadedPath = await uploadTaskAttachment(base64, ext, mimeType);
                
                setAttachments(prev => [
                    ...prev,
                    {
                        id: `att-${Date.now()}`,
                        uri: uploadedPath || asset.uri,
                        name: asset.name,
                        type: (mimeType.startsWith('image/') ? 'image' : 'file') as any
                    }
                ]);
                setIsUploading(false);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (err) {
            console.error('File upload error:', err);
            Alert.alert('Upload Failed', 'Failed to upload selected file.');
            setIsUploading(false);
        }
    };

    const handlePickImage = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Permission to access media library is required.');
                return;
            }
            
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: false,
                quality: 0.8,
            });
            
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                setIsUploading(true);
                
                let base64 = '';
                if (Platform.OS === 'web') {
                    const response = await fetch(asset.uri);
                    const blob = await response.blob();
                    base64 = await new Promise<string>((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => {
                            const res = reader.result as string;
                            resolve(res.split(',')[1] || '');
                        };
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                } else {
                    base64 = await FileSystem.readAsStringAsync(asset.uri, {
                        encoding: FileSystem.EncodingType.Base64
                    });
                }
                
                const ext = asset.uri.split('.').pop() || 'jpg';
                const mimeType = asset.mimeType || 'image/jpeg';
                
                const uploadedPath = await uploadTaskAttachment(base64, ext, mimeType);
                const fileName = asset.fileName || `photo-${Date.now()}.${ext}`;
                
                setAttachments(prev => [
                    ...prev,
                    {
                        id: `att-${Date.now()}`,
                        uri: uploadedPath || asset.uri,
                        name: fileName,
                        type: 'image'
                    }
                ]);
                setIsUploading(false);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (err) {
            console.error('Image upload error:', err);
            Alert.alert('Upload Failed', 'Failed to upload selected image.');
            setIsUploading(false);
        }
    };

    const handleAddLink = () => {
        if (!linkInput.trim()) return;
        let url = linkInput.trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }
        setAttachments(prev => [
            ...prev,
            {
                id: `att-${Date.now()}`,
                uri: url,
                name: linkInput.trim(),
                type: 'file',
                source: 'link'
            }
        ]);
        setLinkInput('');
        setShowLinkInput(false);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const handleRemoveAttachment = (id: string) => {
        setAttachments(prev => prev.filter(att => att.id !== id));
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    // Save action to Supabase
    const showError = (title: string, message: string) => {
        if (isWeb && typeof window !== 'undefined') {
            window.alert(`${title}\n\n${message}`);
        } else {
            Alert.alert(title, message);
        }
    };

    const saveAction = async () => {
        if (!title.trim()) {
            showError('Error', 'Please enter an action title');
            return;
        }
        if (!projectId) {
            showError('Pilih Proyek / Departemen', 'Silakan pilih proyek atau departemen terlebih dahulu sebelum melanjutkan.');
            return;
        }
        if (!dueDate) {
            showError('Error', 'Please select a deadline date');
            return;
        }

        setIsSaving(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        try {
            const reviewerIds = selectedReviewers.map(r => r.id);
            
            // Format date correctly to match API expects
            const payload: any = {
                title: title.trim(),
                projectId: projectId.startsWith('dept-') ? undefined : projectId,
                departmentId: projectId.startsWith('dept-') ? projectId : undefined,
                wbsId: undefined,
                wbsCode: undefined,
                date: dueDate, // API saves date as deadline_date
                status: 'pending',
                priority: priority,
                description: description.trim() || undefined,
                actionType: actionType,
                type: actionType, // both type and actionType map
                module: moduleTarget === 'none' ? 'other' : moduleTarget,
                attachments: attachments,
                requestedBy: profile?.id || undefined
            };

            const createdAction = await createActionApi(payload, reviewerIds);
            
            if (createdAction) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onSave(createdAction);
            } else {
                showError('Error', 'Failed to save action to server.');
            }
        } catch (err: any) {
            console.error('Error saving action:', err);
            showError('Error', err.message || 'An error occurred while saving.');
        } finally {
            setIsSaving(false);
        }
    };

    const modules = [
        { id: 'finance', label: 'Finance', icon: 'card-outline' },
        { id: 'resources', label: 'Resources', icon: 'cube-outline' },
        { id: 'people', label: 'People', icon: 'people-outline' },
        { id: 'clock', label: 'Clock', icon: 'time-outline' },
        { id: 'report', label: 'Report', icon: 'document-text-outline' },
        ...(isAdidayaTenant ? [{ id: 'crew', label: 'Crew', icon: 'construct-outline' }] : []),
    ];
    const selectedModule = modules.find(module => module.id === moduleTarget);
    const selectModule = (module?: (typeof modules)[number]) => {
        setModuleTarget(module ? module.id as Action['module'] : 'none');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };
    const secondaryColor = isWeb ? textColor : '#FFFFFF';
    const deleteButtonStyle = [styles.deleteCircle, {
        backgroundColor: isDark ? 'rgba(255,59,48,0.15)' : 'rgba(255,59,48,0.08)',
    }];
    const deleteIconColor = isDark ? '#FF6961' : '#C62828';
    const fieldSurface = { backgroundColor: fieldBg, borderColor: fieldBorderColor, borderWidth: fieldBorderWidth };

    const linkEditor = (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: isWeb ? 8 : 0, marginBottom: isWeb ? 0 : 12 }}>
            <TextInput
                style={[styles.textInput, { flex: 1, fontSize: 14, color: textColor, backgroundColor: fieldBg, borderColor: fieldBorderColor, borderWidth: fieldBorderWidth }]}
                accessibilityLabel="Web link"
                autoFocus={isWeb}
                autoCapitalize="none"
                onSubmitEditing={isWeb ? handleAddLink : undefined}
                placeholder="Add web link..."
                placeholderTextColor={placeholderColor}
                value={linkInput}
                onChangeText={setLinkInput}
            />
            <TouchableOpacity
                onPress={handleAddLink}
                style={[
                    styles.addLinkButton,
                    {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: linkInput.trim() ? formaColor : formaTintBg,
                        borderColor: linkInput.trim() ? formaColor : formaTintBorder,
                        borderWidth: 1,
                        paddingHorizontal: 16,
                    }
                ]}
                disabled={!linkInput.trim()}
            >
                <Ionicons name="add" size={16} color={linkInput.trim() ? '#FFFFFF' : formaColor} />
                <Text style={{ color: linkInput.trim() ? '#FFFFFF' : formaColor, fontWeight: '700', fontSize: 13.5 }}>Add Link</Text>
            </TouchableOpacity>
        </View>
    );

    const content = (
        <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: Platform.OS === 'ios' ? 22 : 24 }}>
            {/* Header */}
            <View style={[styles.modalHeader, isEmbedded && { paddingBottom: 14 }]}>
                <Text style={[styles.modalTitle, { color: textColor }]}>Add New Action</Text>
                <HeaderCircleButton
                    type="close"
                    onPress={onClose}
                    isDark={isDark}
                    size={32}
                />
            </View>

            {isLoading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#0036F8" />
                    <Text style={{ color: subtextColor, marginTop: 8, fontWeight: '500' }}>Fetching action configuration...</Text>
                </View>
            ) : (
                <ScrollView
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingBottom: isWeb ? 16 : 80, paddingTop: 0 }}
                >
                    <View style={{ gap: isWeb ? 14 : 20, paddingTop: 12 }}>
                        {/* Action Title */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor }]}>Action Title</Text>
                            <TextInput
                                style={[styles.textInput, { color: textColor, backgroundColor: fieldBg, borderColor: fieldBorderColor, borderWidth: fieldBorderWidth }]}
                                placeholder="What needs to be actioned?"
                                placeholderTextColor={placeholderColor}
                                value={title}
                                onChangeText={setTitle}
                            />
                        </View>

                        {/* Project / Department */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor }]}>Project / Department</Text>
                            <TouchableOpacity
                                onPress={() => setIsProjectPickerVisible(true)}
                                style={[styles.textInput, {
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    backgroundColor: fieldBg,
                                    borderColor: fieldBorderColor,
                                    borderWidth: fieldBorderWidth,
                                }]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                    {!!projectCode && (
                                        <View style={[styles.projectBadge, { backgroundColor: '#0036F8', marginRight: 0 }]}>
                                            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                                                {projectCode}
                                            </Text>
                                        </View>
                                    )}
                                    <Text style={{ color: projectTitle ? textColor : placeholderColor, fontSize: 15, fontWeight: projectTitle ? '500' : '400', flexShrink: 1 }} numberOfLines={1}>
                                        {projectTitle || 'Select Project or Department'}
                                    </Text>
                                </View>
                                <Ionicons name={isWeb ? "chevron-down" : "chevron-forward"} size={18} color={subtextColor} />
                            </TouchableOpacity>
                        </View>

                        {/* Action Type */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor, marginBottom: 8 }]}>Action Type</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {ACTION_TYPES.map(type => {
                                    const isSelected = actionType === type.id;
                                    return (
                                        <TouchableOpacity
                                            key={type.id}
                                            onPress={() => {
                                                setActionType(type.id);
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            }}
                                            style={[
                                                styles.typePill,
                                                {
                                                    backgroundColor: isSelected ? (isWeb ? formaColor : '#0036F8') : fieldBg,
                                                    borderColor: isSelected ? (isWeb ? formaColor : '#0036F8') : fieldBorderColor,
                                                    borderWidth: isSelected ? 1 : fieldBorderWidth,
                                                }
                                            ]}
                                        >
                                            <Text style={{ color: isSelected ? '#FFFFFF' : textColor, fontSize: 13, fontWeight: '600' }}>
                                                {type.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Priority */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor }]}>Priority</Text>
                            <SegmentedControl
                                fullWidth={true}
                                style={{
                                    width: '100%',
                                    backgroundColor: fieldBg,
                                    borderColor: fieldBorderColor,
                                    borderWidth: fieldBorderWidth,
                                }}
                                segments={[
                                    { id: 'urgent', label: 'Urgent', icon: 'flame' },
                                    { id: 'high', label: 'High', icon: 'arrow.up' },
                                    { id: 'medium', label: 'Med', icon: 'equal' },
                                    { id: 'low', label: 'Low', icon: 'arrow.down' },
                                ]}
                                activeSegment={priority}
                                onSegmentChange={(val) => setPriority(val as any)}
                            />
                        </View>

                        {/* Deadline */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor }]}>Deadline</Text>
                            <TouchableOpacity
                                onPress={() => setIsDatePickerVisible(true)}
                                style={[styles.textInput, {
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    backgroundColor: fieldBg,
                                    borderColor: fieldBorderColor,
                                    borderWidth: fieldBorderWidth,
                                }]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <Ionicons name="calendar-outline" size={18} color={subtextColor} />
                                    <Text style={{ color: dueDate ? textColor : placeholderColor, fontSize: 15, fontWeight: dueDate ? '500' : '400' }}>
                                        {dueDate ? `${dueDate} at ${dueTime}` : "Select Deadline"}
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={subtextColor} />
                            </TouchableOpacity>
                        </View>

                        {/* Reviewers */}
                        <View style={styles.inputGroup}>
                            {isWeb && <Text style={[styles.inputLabel, { color: subtextColor }]}>Reviewers</Text>}
                            <View style={isWeb ? [styles.webTaskSectionBox, styles.webAssigneeBox, fieldSurface] : undefined}>
                                <View style={isWeb ? styles.webAssigneeActions : { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                    {!isWeb && <Text style={[styles.inputLabel, { color: subtextColor, marginBottom: 0 }]}>Reviewers</Text>}
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        accessibilityLabel="Manage reviewers"
                                        onPress={() => setIsReviewersPickerVisible(true)}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 4,
                                            paddingHorizontal: 12,
                                            paddingVertical: 6,
                                            borderRadius: 9999,
                                            backgroundColor: formaColor
                                        }}
                                    >
                                        <Ionicons name="person-add" size={15} color="#FFFFFF" />
                                        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>{isWeb && selectedReviewers.length ? 'Edit' : 'Assign Reviewers'}</Text>
                                    </TouchableOpacity>
                                </View>
                                {selectedReviewers.length > 0 && (
                                    <View style={[styles.assigneeChips, isWeb && styles.webAssigneeChips]}>
                                        {selectedReviewers.map(member => (
                                            <TouchableOpacity
                                                key={member.id}
                                                accessibilityRole="button"
                                                accessibilityLabel={`Remove ${member.name}`}
                                                onPress={() => {
                                                    setSelectedReviewers(prev => prev.filter(item => item.id !== member.id));
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                }}
                                                style={[
                                                    styles.avatarChip,
                                                    {
                                                        backgroundColor: isWeb ? fieldBg : '#0036F8',
                                                        borderColor: isWeb ? fieldBorderColor : 'transparent'
                                                    }
                                                ]}
                                            >
                                                <View style={[styles.miniAvatar, { backgroundColor: '#FFFFFF', borderColor: 'transparent', width: 20, height: 20 }]}>
                                                    <Text style={[styles.miniAvatarText, { color: '#0036F8', fontSize: 7 }]}>
                                                        {((member.name || 'Staff').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase())}
                                                    </Text>
                                                </View>
                                                <Text numberOfLines={1} style={{ flexShrink: 1, color: secondaryColor, fontSize: 13, fontWeight: '600' }}>{member.name}</Text>
                                                <Ionicons name="close-circle" size={15} color={isWeb ? subtextColor : 'rgba(255,255,255,0.85)'} />
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>
                        </View>

                        {/* Linked Module */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor, marginBottom: 10 }]}>Link to Module (Optional)</Text>
                            {isWeb ? (
                                <PlatformContextMenu
                                    dropdownMenuMode
                                    title="Select module"
                                    actions={[
                                        ...modules.map(module => ({ title: module.label })),
                                        ...(selectedModule ? [{ title: 'Remove module link' }] : []),
                                    ]}
                                    onPress={({ nativeEvent: { index } }) => selectModule(modules[index])}
                                >
                                    <View style={[styles.webDisclosureField, fieldSurface]}>
                                        <Text style={{ flex: 1, color: selectedModule ? textColor : placeholderColor }}>
                                            {selectedModule?.label || 'Select module'}
                                        </Text>
                                        <Ionicons name="chevron-down" size={16} color={subtextColor} />
                                    </View>
                                </PlatformContextMenu>
                            ) : (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                    {modules.map(module => {
                                        const isSelected = moduleTarget === module.id;
                                        return (
                                            <TouchableOpacity
                                                key={module.id}
                                                onPress={() => selectModule(isSelected ? undefined : module)}
                                                style={[
                                                    styles.modulePill,
                                                    {
                                                        backgroundColor: isSelected ? '#0036F8' : fieldBg,
                                                        borderColor: isSelected ? '#0036F8' : fieldBorderColor,
                                                        borderWidth: isSelected ? 1 : fieldBorderWidth,
                                                    }
                                                ]}
                                            >
                                                <Ionicons name={module.icon as any} size={16} color={isSelected ? '#FFFFFF' : textColor} />
                                                <Text style={[styles.modulePillLabel, { color: isSelected ? '#FFFFFF' : textColor }]}>{module.label}</Text>
                                                {isSelected && (
                                                    <Ionicons name="checkmark" size={14} color="#FFFFFF" style={{ marginLeft: 2 }} />
                                                )}
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}
                        </View>

                        {/* Attachments Section */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor, marginBottom: 8 }]}>{isWeb ? 'Attachments' : 'Attachments (Links / Files)'}</Text>

                            {/* List existing attachments */}
                            <View style={{ gap: 8, marginBottom: !isWeb || attachments.length ? 8 : 0 }}>
                                {attachments.map(att => {
                                    const icon = att.source === 'link'
                                        ? 'link-outline'
                                        : att.type === 'image' ? 'image-outline' : 'document-attach-outline';
                                    return (
                                        <View key={att.id} style={[styles.attachmentRow, { backgroundColor: fieldBg, borderColor: fieldBorderColor, borderWidth: fieldBorderWidth }]}>
                                            <Ionicons name={icon} size={18} color={textColor} />
                                            <Text style={{ color: textColor, flex: 1, fontSize: 14 }} numberOfLines={1}>
                                                {att.name}
                                            </Text>
                                            <TouchableOpacity 
                                                accessibilityRole="button"
                                                accessibilityLabel={`Remove attachment ${att.name}`}
                                                onPress={() => handleRemoveAttachment(att.id)}
                                                style={deleteButtonStyle}
                                            >
                                                <Ionicons name="trash-outline" size={16} color={deleteIconColor} />
                                            </TouchableOpacity>
                                        </View>
                                    );
                                })}
                            </View>

                            {!isWeb && linkEditor}
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                                {isWeb && (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        accessibilityState={{ expanded: showLinkInput }}
                                        onPress={() => setShowLinkInput(open => !open)}
                                        style={[
                                            styles.mediaButton,
                                            {
                                                backgroundColor: showLinkInput ? formaColor : formaTintBg,
                                                borderColor: showLinkInput ? formaColor : formaTintBorder,
                                            },
                                        ]}
                                    >
                                        <Ionicons name="link-outline" size={17} color={showLinkInput ? '#FFFFFF' : formaColor} />
                                        <Text style={{ color: showLinkInput ? '#FFFFFF' : formaColor, fontSize: 13, fontWeight: '600' }}>Link</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    onPress={handlePickImage}
                                    style={[
                                        styles.mediaButton,
                                        {
                                            backgroundColor: formaTintBg,
                                            borderColor: formaTintBorder,
                                            borderWidth: 1
                                        }
                                    ]}
                                    disabled={isUploading}
                                >
                                    <Ionicons name="image-outline" size={17} color={formaColor} />
                                    <Text style={{ color: formaColor, fontSize: 13, fontWeight: '600' }}>{isWeb ? 'Photo' : 'Pick Photo'}</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handlePickFile}
                                    style={[
                                        styles.mediaButton,
                                        {
                                            backgroundColor: formaTintBg,
                                            borderColor: formaTintBorder,
                                            borderWidth: 1
                                        }
                                    ]}
                                    disabled={isUploading}
                                >
                                    <Ionicons name="document-attach-outline" size={17} color={formaColor} />
                                    <Text style={{ color: formaColor, fontSize: 13, fontWeight: '600' }}>{isWeb ? 'File' : 'Upload File'}</Text>
                                </TouchableOpacity>
                            </View>
                            {isWeb && showLinkInput && linkEditor}

                            {isUploading && (
                                 <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
                                    <ActivityIndicator size="small" color="#0036F8" />
                                    <Text style={{ color: subtextColor, fontSize: 12, fontWeight: '500' }}>Uploading attachment...</Text>
                                </View>
                            )}
                        </View>

                        {/* Notes / Description */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: subtextColor }]}>Notes / Description</Text>
                            <TextInput
                                style={[styles.textArea, { color: textColor, backgroundColor: fieldBg, borderColor: fieldBorderColor, borderWidth: fieldBorderWidth }]}
                                placeholder="Specify action descriptions or guidelines..."
                                placeholderTextColor={placeholderColor}
                                multiline
                                numberOfLines={4}
                                value={description}
                                onChangeText={setDescription}
                            />
                        </View>
                    </View>
                  </ScrollView>
            )}

            {/* Footer Action */}
            <View style={[styles.modalActionsSection, { marginTop: 'auto', paddingTop: 16 }]}>
                <TouchableOpacity
                    style={[
                        styles.primaryButton,
                        {
                            backgroundColor: FormaBlue[700],
                            opacity: (isSaving || isUploading) ? 0.6 : 1,
                        }
                    ]}
                    onPress={saveAction}
                    disabled={isSaving || isUploading}
                    activeOpacity={0.8}
                >
                    {isSaving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Ionicons name="add" size={20} color="#FFFFFF" />
                            <Text style={styles.primaryButtonText}>Create Action</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
    const pickers = (
        <>
            {/* Pickers */}
            <SearchablePicker
                visible={isProjectPickerVisible}
                onClose={() => setIsProjectPickerVisible(false)}
                title="Select Project / Department"
                sections={[
                    {
                        title: 'Projects',
                        data: projects.map(p => ({ id: p.id, label: p.title, sublabel: p.code || undefined }))
                    },
                    {
                        title: 'Departments',
                        data: departments.map(d => ({ id: d.id, label: d.name, sublabel: d.code || 'DEPT' }))
                    }
                ]}
                selectedId={projectId}
                onSelect={(item: { id: string; label: string; sublabel?: string }) => {
                    setProjectId(item.id);
                    setProjectTitle(item.label);
                    setProjectCode(item.sublabel || '');
                }}
            />

            <MultiSearchablePicker
                visible={isReviewersPickerVisible}
                onClose={() => setIsReviewersPickerVisible(false)}
                title="Select Reviewers"
                tintColor={isWeb ? formaColor : undefined}
                items={profiles.map(m => ({ id: m.id, label: m.name }))}
                selectedIds={selectedReviewers.map(r => r.id)}
                emptyTitle="No reviewers found"
                emptySubtitle="Select another project or department to assign reviewers"
                onSave={(selectedItems) => {
                    const mapped = selectedItems.map(item => {
                        const prof = profiles.find(p => p.id === item.id);
                        return { id: item.id, name: item.label, avatar: prof?.avatar };
                    });
                    setSelectedReviewers(mapped);
                }}
            />

            <LiquidDatePicker
                visible={isDatePickerVisible}
                onClose={() => setIsDatePickerVisible(false)}
                currentDate={dueDate}
                currentTime={dueTime}
                onSelect={(date, time) => {
                    setDueDate(date);
                    if (time) setDueTime(time);
                }}
            />
        </>
    );

    if (isEmbedded) {
        return isOpened ? <>{content}{pickers}</> : null;
    }

    return (
        <Modal
            visible={isOpened}
            animationType="slide"
            transparent
            statusBarTranslucent
            navigationBarTranslucent={Platform.OS === 'android'}
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
                <View style={[styles.modalContent, { height: '92%', backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF' }]}>
                    {content}
                </View>
            </View>
            {pickers}
        </Modal>
    );
};

const styles = StyleSheet.create({
    deleteCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },

    webDisclosureField: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: 22,
    },

    webAssigneeChips: {
        flex: 1,
        minWidth: 0,
    },

    assigneeChips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },

    webAssigneeActions: {
        flexShrink: 0,
    },

    webAssigneeBox: {
        flexDirection: 'row-reverse',
        alignItems: 'flex-start',
    },

    webTaskSectionBox: {
        minHeight: 48,
        borderRadius: 20,
        paddingHorizontal: 10,
        paddingVertical: 8,
        gap: 8,
    },

    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'flex-end',
        paddingHorizontal: Platform.OS === 'ios' ? 8 : 0,
        paddingBottom: Platform.OS === 'ios' ? 8 : 0,
    },
    modalContent: {
        borderRadius: Platform.OS === 'ios' ? 56 : 40,
        borderBottomLeftRadius: Platform.OS === 'ios' ? 56 : 0,
        borderBottomRightRadius: Platform.OS === 'ios' ? 56 : 0,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: Platform.OS === 'android' ? 16 : 10,
        overflow: 'hidden',
    },
    modalDragIndicator: {
        width: 40,
        height: 5,
        backgroundColor: 'rgba(142,142,147,0.3)',
        borderRadius: 2.5,
        alignSelf: 'center',
        marginBottom: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
        flex: 1,
        marginRight: 16,
        letterSpacing: -0.4,
    },
    primaryButton: {
        width: '100%',
        height: 50,
        borderRadius: 25,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    modalActionsSection: {
        paddingTop: 8,
        marginTop: 4,
    },
    inputGroup: {
        marginBottom: 8,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
        marginLeft: 4,
    },
    textInput: {
        borderRadius: 9999,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 15,
        fontWeight: '400',
        height: 48,
    },
    textArea: {
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 15,
        fontWeight: '400',
        minHeight: 100,
        textAlignVertical: 'top',
    },
    avatarChip: {
        maxWidth: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 9999,
        borderWidth: 1,
        borderColor: 'rgba(142,142,147,0.1)',
        gap: 6,
    },
    miniAvatar: {
        width: 22,
        height: 22,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
    },
    miniAvatarText: {
        fontSize: 8,
        fontWeight: '800',
    },
    projectBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 9999,
        marginRight: 4,
    },
    typePill: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 9999,
        borderWidth: 1,
    },
    modulePill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 9999,
        borderWidth: 1,
        gap: 6,
    },
    modulePillLabel: {
        fontSize: 13.5,
        fontWeight: '600',
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    attachmentRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 9999,
    },
    addLinkButton: {
        height: 48,
        paddingHorizontal: 20,
        borderRadius: 9999,
        justifyContent: 'center',
        alignItems: 'center',
    },
    mediaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        height: 42,
        borderRadius: 9999,
        borderWidth: 1,
        borderColor: 'rgba(128,128,128,0.2)',
    }
});
