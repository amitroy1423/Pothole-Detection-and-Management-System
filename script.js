// Global Variables
let userLocation = { lat: null, lng: null, accuracy: null };
let locationWatchId = null;
let potholeReports = [];
let webcamStream = null;
let mediaRecorder = null;
let recordedChunks = [];
let uploadedMedia = { type: null, data: null, fileName: null };
let map = null;
let markers = [];

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    requestLocationPermission();
    setupTabNavigation();
    setupFileUploads();
    setupWebcam();
    setupForm();
    setupFilters();
    setupAuthority();
    loadSampleData();
}

// ==================== LOCATION TRACKING ====================

function requestLocationPermission() {
    if ('geolocation' in navigator) {
        showToast('Requesting location permission...', 'info');

        navigator.geolocation.getCurrentPosition(
            (position) => {
                updateLocation(position);
                startLocationTracking();
                showToast('Location tracking activated!', 'success');
            },
            (error) => {
                handleLocationError(error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    } else {
        showToast('Geolocation is not supported by your browser', 'error');
    }
}

function startLocationTracking() {
    if ('geolocation' in navigator) {
        locationWatchId = navigator.geolocation.watchPosition(
            (position) => {
                updateLocation(position);
            },
            (error) => {
                console.error('Location tracking error:', error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 10000
            }
        );
    }
}

function updateLocation(position) {
    userLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy
    };

    // Update UI
    document.getElementById('lat').textContent = userLocation.lat.toFixed(6);
    document.getElementById('lng').textContent = userLocation.lng.toFixed(6);
    document.getElementById('accuracy').textContent = userLocation.accuracy.toFixed(2);

    const indicator = document.getElementById('locationIndicator');
    const locationText = document.getElementById('locationText');
    indicator.classList.add('active');
    locationText.textContent = 'Location Tracking Active';
}

function handleLocationError(error) {
    const locationText = document.getElementById('locationText');
    let message = '';

    switch(error.code) {
        case error.PERMISSION_DENIED:
            message = 'Location permission denied';
            break;
        case error.POSITION_UNAVAILABLE:
            message = 'Location unavailable';
            break;
        case error.TIMEOUT:
            message = 'Location request timeout';
            break;
        default:
            message = 'Location error';
    }

    locationText.textContent = message;
    showToast(message, 'error');
}

// ==================== TAB NAVIGATION ====================

function setupTabNavigation() {
    const tabButtons = document.querySelectorAll('.tab-btn');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetTab = button.dataset.tab;
            switchTab(targetTab);
        });
    });
}

function switchTab(tabName) {
    // Update buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Update content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(`${tabName}-tab`).classList.add('active');

    // Special actions for specific tabs
    if (tabName === 'view') {
        updateReportsList();
        updateStatistics();
        initializeMap();
    } else if (tabName === 'authority') {
        updateAuthorityDashboard();
    }
}

// ==================== FILE UPLOADS ====================

function setupFileUploads() {
    // Image Upload
    const imageDropZone = document.getElementById('imageDropZone');
    const imageInput = document.getElementById('imageInput');

    setupDropZone(imageDropZone, imageInput, 'image');

    // Video Upload
    const videoDropZone = document.getElementById('videoDropZone');
    const videoInput = document.getElementById('videoInput');

    setupDropZone(videoDropZone, videoInput, 'video');
}

function setupDropZone(dropZone, input, type) {
    // Click to browse
    dropZone.addEventListener('click', () => {
        input.click();
    });

    // File selected
    input.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0], type);
        }
    });

    // Drag and drop
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');

        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0], type);
        }
    });
}

function handleFile(file, type) {
    // Validate file
    const maxSize = type === 'image' ? 10 * 1024 * 1024 : 50 * 1024 * 1024; // 10MB or 50MB

    if (file.size > maxSize) {
        showToast(`File too large! Max size: ${type === 'image' ? '10MB' : '50MB'}`, 'error');
        return;
    }

    // Validate file type
    const validTypes = type === 'image' 
        ? ['image/jpeg', 'image/jpg', 'image/png']
        : ['video/mp4', 'video/quicktime', 'video/x-msvideo'];

    if (!validTypes.includes(file.type)) {
        showToast('Invalid file type!', 'error');
        return;
    }

    // Read and preview file
    const reader = new FileReader();
    reader.onload = (e) => {
        uploadedMedia = {
            type: type,
            data: e.target.result,
            fileName: file.name
        };

        displayPreview(type, e.target.result, file.name);
        showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} uploaded successfully!`, 'success');
    };
    reader.readAsDataURL(file);
}

function displayPreview(type, data, fileName) {
    const previewContainer = document.getElementById(`${type}Preview`);
    previewContainer.innerHTML = '';

    const previewItem = document.createElement('div');
    previewItem.className = 'preview-item';

    if (type === 'image') {
        const img = document.createElement('img');
        img.src = data;
        previewItem.appendChild(img);
    } else {
        const video = document.createElement('video');
        video.src = data;
        video.controls = true;
        previewItem.appendChild(video);
    }

    const fileInfo = document.createElement('div');
    fileInfo.className = 'file-info';
    fileInfo.textContent = fileName;
    previewItem.appendChild(fileInfo);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.onclick = () => {
        uploadedMedia = { type: null, data: null, fileName: null };
        previewContainer.innerHTML = '';
    };
    previewItem.appendChild(removeBtn);

    previewContainer.appendChild(previewItem);
}

// ==================== WEBCAM ====================

function setupWebcam() {
    const startBtn = document.getElementById('startWebcam');
    const captureBtn = document.getElementById('capturePhoto');
    const startRecBtn = document.getElementById('startRecording');
    const stopRecBtn = document.getElementById('stopRecording');

    startBtn.addEventListener('click', startWebcam);
    captureBtn.addEventListener('click', capturePhoto);
    startRecBtn.addEventListener('click', startRecording);
    stopRecBtn.addEventListener('click', stopRecording);
}

async function startWebcam() {
    try {
        const constraints = {
            video: { facingMode: 'environment' },
            audio: false
        };

        webcamStream = await navigator.mediaDevices.getUserMedia(constraints);
        const video = document.getElementById('webcamVideo');
        video.srcObject = webcamStream;

        document.getElementById('startWebcam').disabled = true;
        document.getElementById('capturePhoto').disabled = false;
        document.getElementById('startRecording').disabled = false;

        showToast('Webcam started!', 'success');
    } catch (error) {
        console.error('Webcam error:', error);
        showToast('Failed to access webcam', 'error');
    }
}

function capturePhoto() {
    const video = document.getElementById('webcamVideo');
    const canvas = document.getElementById('webcamCanvas');
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL('image/jpeg');

    uploadedMedia = {
        type: 'webcam',
        data: imageData,
        fileName: `webcam_${Date.now()}.jpg`
    };

    displayWebcamPreview(imageData, 'image');
    showToast('Photo captured!', 'success');
}

function startRecording() {
    try {
        recordedChunks = [];
        const options = { mimeType: 'video/webm;codecs=vp9' };

        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            options.mimeType = 'video/webm';
        }

        mediaRecorder = new MediaRecorder(webcamStream, options);

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                recordedChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = () => {
            const blob = new Blob(recordedChunks, { type: 'video/webm' });
            const videoURL = URL.createObjectURL(blob);

            uploadedMedia = {
                type: 'webcam',
                data: videoURL,
                fileName: `webcam_video_${Date.now()}.webm`
            };

            displayWebcamPreview(videoURL, 'video');
            showToast('Recording saved!', 'success');
        };

        mediaRecorder.start();

        document.getElementById('startRecording').hidden = true;
        document.getElementById('stopRecording').hidden = false;
        document.getElementById('stopRecording').disabled = false;

        showToast('Recording started...', 'info');
    } catch (error) {
        console.error('Recording error:', error);
        showToast('Failed to start recording', 'error');
    }
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();

        document.getElementById('startRecording').hidden = false;
        document.getElementById('stopRecording').hidden = true;
    }
}

function displayWebcamPreview(data, mediaType) {
    const previewContainer = document.getElementById('webcamPreview');
    previewContainer.innerHTML = '';

    const previewItem = document.createElement('div');
    previewItem.className = 'preview-item';

    if (mediaType === 'image') {
        const img = document.createElement('img');
        img.src = data;
        previewItem.appendChild(img);
    } else {
        const video = document.createElement('video');
        video.src = data;
        video.controls = true;
        previewItem.appendChild(video);
    }

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.onclick = () => {
        uploadedMedia = { type: null, data: null, fileName: null };
        previewContainer.innerHTML = '';
    };
    previewItem.appendChild(removeBtn);

    previewContainer.appendChild(previewItem);
}

// ==================== FORM SUBMISSION ====================

function setupForm() {
    const form = document.getElementById('potholeForm');

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        submitReport();
    });
}

function submitReport() {
    // Validate location
    if (!userLocation.lat || !userLocation.lng) {
        showToast('Please enable location tracking first!', 'error');
        return;
    }

    // Validate media
    if (!uploadedMedia.data) {
        showToast('Please upload an image, video, or capture from webcam!', 'error');
        return;
    }

    // Get form data
    const severity = document.getElementById('severity').value;
    const description = document.getElementById('description').value;

    if (!severity || !description) {
        showToast('Please fill in all fields!', 'error');
        return;
    }

    // Create report object
    const report = {
        id: Date.now(),
        location: { ...userLocation },
        timestamp: new Date().toISOString(),
        severity: severity,
        description: description,
        mediaType: uploadedMedia.type,
        mediaData: uploadedMedia.data,
        fileName: uploadedMedia.fileName,
        status: 'pending'
    };

    // Add to reports
    potholeReports.push(report);

    // Save to localStorage
    saveReports();

    // Reset form
    document.getElementById('potholeForm').reset();
    uploadedMedia = { type: null, data: null, fileName: null };
    document.getElementById('imagePreview').innerHTML = '';
    document.getElementById('videoPreview').innerHTML = '';
    document.getElementById('webcamPreview').innerHTML = '';

    // Show success message and switch to view tab
    showToast('Pothole report submitted successfully!', 'success');
    setTimeout(() => {
        switchTab('view');
    }, 1000);
}

// ==================== FILTERS ====================

function setupFilters() {
    const severityFilter = document.getElementById('filterSeverity');
    const statusFilter = document.getElementById('filterStatus');
    const clearBtn = document.getElementById('clearFilters');

    severityFilter.addEventListener('change', updateReportsList);
    statusFilter.addEventListener('change', updateReportsList);
    clearBtn.addEventListener('click', () => {
        severityFilter.value = '';
        statusFilter.value = '';
        updateReportsList();
    });
}

// ==================== REPORTS DISPLAY ====================

function updateReportsList() {
    const reportsList = document.getElementById('reportsList');
    const severityFilter = document.getElementById('filterSeverity').value;
    const statusFilter = document.getElementById('filterStatus').value;

    // Filter reports
    let filteredReports = potholeReports;

    if (severityFilter) {
        filteredReports = filteredReports.filter(r => r.severity === severityFilter);
    }

    if (statusFilter) {
        filteredReports = filteredReports.filter(r => r.status === statusFilter);
    }

    // Sort by timestamp (newest first)
    filteredReports.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Display reports
    reportsList.innerHTML = '';

    if (filteredReports.length === 0) {
        reportsList.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 40px;">No reports found</p>';
        return;
    }

    filteredReports.forEach(report => {
        const reportCard = createReportCard(report);
        reportsList.appendChild(reportCard);
    });
}

function createReportCard(report) {
    const card = document.createElement('div');
    card.className = 'report-card';

    // Media element
    const mediaDiv = document.createElement('div');
    if (report.mediaType === 'image' || report.mediaType === 'webcam') {
        const img = document.createElement('img');
        img.src = report.mediaData;
        img.alt = 'Pothole image';
        mediaDiv.appendChild(img);
    } else if (report.mediaType === 'video') {
        const video = document.createElement('video');
        video.src = report.mediaData;
        video.controls = true;
        mediaDiv.appendChild(video);
    }

    // Details
    const detailsDiv = document.createElement('div');
    detailsDiv.className = 'report-details';

    const timestamp = new Date(report.timestamp).toLocaleString();

    detailsDiv.innerHTML = `
        <h4>Report #${report.id}</h4>
        <p><strong>Location:</strong> ${report.location.lat.toFixed(6)}, ${report.location.lng.toFixed(6)}</p>
        <p><strong>Time:</strong> ${timestamp}</p>
        <p><strong>Description:</strong> ${report.description}</p>
        <div>
            <span class="severity-badge severity-${report.severity}">${report.severity}</span>
            <span class="status-badge status-${report.status}">${formatStatus(report.status)}</span>
        </div>
    `;

    card.appendChild(mediaDiv);
    card.appendChild(detailsDiv);

    return card;
}

function formatStatus(status) {
    return status.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

// ==================== STATISTICS ====================

function updateStatistics() {
    const total = potholeReports.length;
    const pending = potholeReports.filter(r => r.status === 'pending').length;
    const inProgress = potholeReports.filter(r => r.status === 'in-progress').length;
    const fixed = potholeReports.filter(r => r.status === 'fixed').length;

    document.getElementById('totalReports').textContent = total;
    document.getElementById('pendingReports').textContent = pending;
    document.getElementById('inProgressReports').textContent = inProgress;
    document.getElementById('fixedReports').textContent = fixed;
}

// ==================== MAP ====================

function initializeMap() {
    if (map) {
        updateMapMarkers();
        return;
    }

    // Default center (user location or default)
    const center = userLocation.lat 
        ? [userLocation.lat, userLocation.lng]
        : [22.5726, 88.3639];

    map = L.map('map').setView(center, 13);

    // Add tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(map);

    // Add markers
    updateMapMarkers();
}

function updateMapMarkers() {
    if (!map) return;

    // Clear existing markers
    markers.forEach(marker => marker.remove());
    markers = [];

    // Add new markers
    potholeReports.forEach(report => {
        const color = getSeverityColor(report.severity);

        const marker = L.circleMarker([report.location.lat, report.location.lng], {
            radius: 8,
            fillColor: color,
            color: '#fff',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.8
        }).addTo(map);

        const popupContent = `
            <div style="min-width: 200px;">
                <strong>Report #${report.id}</strong><br>
                <strong>Severity:</strong> ${report.severity}<br>
                <strong>Status:</strong> ${formatStatus(report.status)}<br>
                <strong>Description:</strong> ${report.description}<br>
                <em>${new Date(report.timestamp).toLocaleString()}</em>
            </div>
        `;

        marker.bindPopup(popupContent);
        markers.push(marker);
    });

    // Fit bounds if there are markers
    if (markers.length > 0) {
        const group = L.featureGroup(markers);
        map.fitBounds(group.getBounds().pad(0.1));
    }
}

function getSeverityColor(severity) {
    const colors = {
        'Minor': '#10b981',
        'Moderate': '#f59e0b',
        'Severe': '#ef4444',
        'Critical': '#7f1d1d'
    };
    return colors[severity] || '#6b7280';
}

// ==================== AUTHORITY DASHBOARD ====================

function setupAuthority() {
    document.getElementById('exportData').addEventListener('click', exportData);
    document.getElementById('clearAllData').addEventListener('click', clearAllData);
}

function updateAuthorityDashboard() {
    const container = document.getElementById('authorityReports');
    container.innerHTML = '';

    if (potholeReports.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 40px;">No reports available</p>';
        return;
    }

    // Sort by status priority (pending first)
    const sortedReports = [...potholeReports].sort((a, b) => {
        const priority = { 'pending': 1, 'in-progress': 2, 'fixed': 3 };
        return priority[a.status] - priority[b.status];
    });

    sortedReports.forEach(report => {
        const card = createAuthorityCard(report);
        container.appendChild(card);
    });
}

function createAuthorityCard(report) {
    const card = document.createElement('div');
    card.className = 'authority-card';

    const timestamp = new Date(report.timestamp).toLocaleString();

    card.innerHTML = `
        <div class="authority-card-header">
            <div>
                <h4>Report #${report.id}</h4>
                <span class="severity-badge severity-${report.severity}">${report.severity}</span>
                <span class="status-badge status-${report.status}">${formatStatus(report.status)}</span>
            </div>
            <div>
                <select class="status-select" data-id="${report.id}">
                    <option value="pending" ${report.status === 'pending' ? 'selected' : ''}>Pending</option>
                    <option value="in-progress" ${report.status === 'in-progress' ? 'selected' : ''}>In Progress</option>
                    <option value="fixed" ${report.status === 'fixed' ? 'selected' : ''}>Fixed</option>
                </select>
            </div>
        </div>
        <p><strong>Location:</strong> ${report.location.lat.toFixed(6)}, ${report.location.lng.toFixed(6)}</p>
        <p><strong>Reported:</strong> ${timestamp}</p>
        <p><strong>Description:</strong> ${report.description}</p>
        <p><strong>File:</strong> ${report.fileName}</p>
    `;

    // Add status change listener
    const statusSelect = card.querySelector('.status-select');
    statusSelect.addEventListener('change', (e) => {
        updateReportStatus(report.id, e.target.value);
    });

    return card;
}

function updateReportStatus(reportId, newStatus) {
    const report = potholeReports.find(r => r.id === reportId);
    if (report) {
        report.status = newStatus;
        saveReports();
        updateAuthorityDashboard();
        updateStatistics();
        updateMapMarkers();
        showToast(`Status updated to ${formatStatus(newStatus)}`, 'success');
    }
}

function exportData() {
    const dataStr = JSON.stringify(potholeReports, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `pothole_reports_${Date.now()}.json`;
    link.click();

    showToast('Data exported successfully!', 'success');
}

function clearAllData() {
    if (confirm('Are you sure you want to delete all reports? This cannot be undone.')) {
        potholeReports = [];
        saveReports();
        updateReportsList();
        updateStatistics();
        updateAuthorityDashboard();
        if (map) updateMapMarkers();
        showToast('All data cleared', 'success');
    }
}

// ==================== DATA PERSISTENCE ====================

function saveReports() {
    try {
        localStorage.setItem('potholeReports', JSON.stringify(potholeReports));
    } catch (error) {
        console.error('Error saving reports:', error);
    }
}

function loadReports() {
    try {
        const saved = localStorage.getItem('potholeReports');
        if (saved) {
            potholeReports = JSON.parse(saved);
        }
    } catch (error) {
        console.error('Error loading reports:', error);
    }
}

function loadSampleData() {
    // Load from localStorage first
    loadReports();

    // If no data, add sample reports
    if (potholeReports.length === 0) {
        // Sample data would go here if needed
        console.log('No existing reports found');
    }
}

// ==================== TOAST NOTIFICATIONS ====================

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ==================== CLEANUP ====================

window.addEventListener('beforeunload', () => {
    // Stop location tracking
    if (locationWatchId !== null) {
        navigator.geolocation.clearWatch(locationWatchId);
    }

    // Stop webcam
    if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
    }
});
