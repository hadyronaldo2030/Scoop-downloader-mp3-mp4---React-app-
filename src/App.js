import React, { useState, useEffect, useRef, useCallback } from 'react'; // تم إضافة useCallback
import { ToastContainer, toast, Flip } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import Login from './components/Login';
import Register from './components/Register';
import './App.css';

// Import Heroicons for a consistent UI
import {
  SunIcon, MoonIcon, HomeIcon, ArrowDownTrayIcon, PlayIcon,
  MagnifyingGlassIcon, XMarkIcon, ChevronDownIcon, ChevronUpIcon,
  UserIcon, ArrowRightOnRectangleIcon, CheckCircleIcon, ExclamationTriangleIcon,
  InformationCircleIcon, ArchiveBoxArrowDownIcon,
  ClipboardDocumentListIcon // For download manager
} from '@heroicons/react/24/outline'; // Using outline icons for line-based style


// --- Helper Functions (خارج المكون) ---

/**
 * Displays standardized notifications using react-toastify
 * @param {string} msg - The message to display.
 * @param {'info'|'success'|'warning'|'error'} [type='info'] - The type of notification.
 */
const showNotification = (msg, type = 'info') => {
  switch (type) {
    case 'success':
      toast.success(msg, { className: 'bg-accent-DEFAULT text-white' });
      break;
    case 'warning':
      toast.warn(msg, { className: 'bg-warning-DEFAULT text-white' });
      break;
    case 'error':
      toast.error(msg, { className: 'bg-danger-DEFAULT text-white' });
      break;
    default:
      toast.info(msg, { className: 'bg-info-DEFAULT text-white' });
      break;
  }
};

/**
 * Sanitizes a filename by removing special characters and excess whitespace
 * @param {string} filename - The original filename/title.
 * @returns {string} - The sanitized filename.
 */
const sanitizeFilename = (filename) => {
  // Unicode-aware regex to allow letters, numbers, and spaces
  let sanitized = filename.replace(/[^\p{L}\p{N}\s]+/gu, '').trim();
  // Replace multiple spaces with a single space
  sanitized = sanitized.replace(/\s+/g, ' ');
  return sanitized;
};
// -----------------------------------------------------------------


function App() {
  // --- State Variables ---
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [playlistVideos, setPlaylistVideos] = useState([]);
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState('mp3');
  const [downloadQuality, setDownloadQuality] = useState('720');

  // Download Management State
  const [downloads, setDownloads] = useState({}); // Stores current download status (progress, status, etc.)
  const [downloadQueue, setDownloadQueue] = useState([]); // Queue for sequential downloads
  const [showQueue, setShowQueue] = useState(false); // Toggle visibility of the download queue

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [videosPerPage] = useState(20);

  // Media Player State
  const [playingVideoUrl, setPlayingVideoUrl] = useState(null);
  const [mediaType, setMediaType] = useState(''); // 'video' or 'audio'
  const [clipboardContent, setClipboardContent] = useState(''); // Stores URL detected from clipboard

  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');

  // Ref for queue processing to ensure only one item is processed at a time
  const isProcessingQueueRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();

  // --- Download Management Functions (معالجة ESLint) ---

  // Polls the server to get real-time download status (progress, status, size)
  const checkDownloadStatus = useCallback((downloadId) => { // تم إضافة useCallback
    const interval = setInterval(async () => {
      try {
        // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
        const response = await fetch(`http://localhost:5000/download-status/${downloadId}`);
        const data = await response.json();

        setDownloads(prev => {
          const updatedDownload = {
            ...prev[downloadId],
            progress: data.progress,
            status: data.status,
            fileSize: data.fileSize || prev[downloadId]?.fileSize,
            format: data.format || prev[downloadId]?.format
          };
          return { ...prev, [downloadId]: updatedDownload };
        });

        // Stop polling and update UI/queue upon final status
        if (data.status === 'completed' || data.status === 'failed' || data.status === 'cancelled') {
          clearInterval(interval);
          isProcessingQueueRef.current = false; // Allow next item to be processed

          if (data.status === 'completed') {
            showNotification(`اكتمل تحميل ${data.title}.`, 'success');
            setDownloads(prev => ({
              ...prev,
              [downloadId]: {
                ...prev[downloadId],
                progress: 100,
                status: 'completed',
                // Construct final download URL
                // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
                fileUrl: data.tempFilename ? `http://localhost:5000/download-final/${data.tempFilename}?title=${encodeURIComponent(data.title)}&format=${data.format}` : null,
                fileSize: data.fileSize || prev[downloadId]?.fileSize,
                format: data.format || prev[downloadId]?.format
              }
            }));
          } else {
            showNotification(`${data.status === 'cancelled' ? 'تم إلغاء' : 'فشل'} تحميل ${data.title}.`, data.status === 'cancelled' ? 'warning' : 'error');
            // Remove failed/cancelled download from the active list
            setDownloads(prevDownloads => {
              const newDownloads = { ...prevDownloads };
              delete newDownloads[downloadId];
              return newDownloads;
            });
          }

          setDownloadQueue(prevQueue => prevQueue.slice(1)); // Remove processed item from queue
        }
      } catch (error) {
        console.error('Error checking download status:', error);
        clearInterval(interval);
        isProcessingQueueRef.current = false;
        showNotification('فشل تتبع حالة التحميل.', 'error');
        // Clean up UI state
        setDownloads(prevDownloads => {
          const newDownloads = { ...prevDownloads };
          delete newDownloads[downloadId];
          return newDownloads;
        });
        setDownloadQueue(prevQueue => prevQueue.slice(1)); // Remove the problematic item
      }
    }, 1000); // Poll every second
    return () => clearInterval(interval); // Cleanup function for safety
  }, []); // لا تحتاج مصفوفة الاعتماديات هذه إلى `setDownloads` و `setDownloadQueue` لأنها تستخدم شكل دالة تحديث الحالة

  // Initiates the download for the next item in the queue
  const processDownloadQueue = useCallback(async () => { // تم إضافة useCallback
    // Only proceed if there are items and no download is currently in progress
    if (downloadQueue.length > 0 && !isProcessingQueueRef.current) {
      isProcessingQueueRef.current = true;
      const nextVideo = downloadQueue[0];
      try {
        const sanitizedTitle = sanitizeFilename(nextVideo.title);
        // Start the single video download via API
        // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
        const response = await fetch(`http://localhost:5000/download-single?url=${encodeURIComponent(nextVideo.url)}&format=${nextVideo.format}&quality=${nextVideo.quality}&title=${encodeURIComponent(sanitizedTitle)}`);
        const data = await response.json();

        if (response.ok) {
          // Add the download to the 'downloads' list to show progress
          setDownloads(prev => ({
            ...prev,
            [data.downloadId]: {
              title: sanitizedTitle,
              status: 'in_progress',
              progress: 0,
              error: null,
              isBatch: false,
              format: nextVideo.format
            }
          }));
          showNotification(`بدأ تنزيل ${nextVideo.title}.`, 'info');
          checkDownloadStatus(data.downloadId); // Start polling for status updates
        } else {
          throw new Error(data.error);
        }
      } catch (error) {
        console.error('Error starting download:', error);
        isProcessingQueueRef.current = false;
        showNotification(`فشل بدء التحميل: ${error.message}`, 'error');
        setDownloadQueue(prevQueue => prevQueue.slice(1)); // Remove the failed item
      }
    }
  }, [downloadQueue, isProcessingQueueRef, checkDownloadStatus]); // تم اختصار الاعتماديات إلى الأساسيات

  // --- Effects ---

  // Effect to apply dark mode class to the document element
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Effect to check login status and handle Google OAuth callback on app load
  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUsername = localStorage.getItem('username');

    // Check for existing local storage token
    if (token && storedUsername) {
      setIsLoggedIn(true);
      setUsername(storedUsername);
    }

    // Handle Google OAuth callback from the backend redirect
    const params = new URLSearchParams(location.search);
    const googleToken = params.get('token');
    const googleUsername = params.get('username');

    if (googleToken && googleUsername) {
      localStorage.setItem('token', googleToken);
      localStorage.setItem('username', googleUsername);
      setIsLoggedIn(true);
      setUsername(googleUsername);
      showNotification(`مرحباً بك، ${googleUsername}! تم تسجيل الدخول بنجاح عبر جوجل.`, 'success');
      navigate('/', { replace: true }); // Clean up URL query parameters
    }
  }, [location.search, navigate]);

  // Effect to redirect unauthenticated users to the login page
  useEffect(() => {
    if (!isLoggedIn && location.pathname === '/') {
      navigate('/login');
    }
  }, [isLoggedIn, navigate, location.pathname]);

  // Initial message display effect
  useEffect(() => {
    setMessage('أدخل رابط فيديو، رابط قائمة تشغيل أو كلمة بحث. يدعم الآن منصات أخرى غير يوتيوب!');
  }, []);

  // Effect to continuously check for a URL in the clipboard
  useEffect(() => {
    const checkClipboard = async () => {
      try {
        if (navigator.clipboard) {
          const text = await navigator.clipboard.readText();
          // Check if the content is a potential URL
          if (text && (text.startsWith('http://') || text.startsWith('https://'))) {
            setClipboardContent(text);
          } else {
            setClipboardContent('');
          }
        }
      } catch (err) {
        console.error('Failed to read clipboard contents: ', err);
      }
    };
    const interval = setInterval(checkClipboard, 2000);
    return () => clearInterval(interval); // Cleanup function
  }, []);

  // Effect to process the download queue sequentially (تم إصلاح المشكلة هنا)
  useEffect(() => {
    // هذه الدالة الآن مستقرة بسبب استخدام useCallback في تعريفها.
    processDownloadQueue();
  }, [downloadQueue, processDownloadQueue]); // تم إضافة processDownloadQueue كاعتمادية

  // --- Search and Selection Handlers ---

  // Handles search query submission or playlist link submission
  const handleSearchOrPlaylist = async (e) => {
    e.preventDefault();
    if (!query) {
      showNotification('الرجاء إدخال كلمة بحث أو رابط.', 'warning');
      return;
    }

    setIsLoading(true);
    setSearchResults([]);
    setPlaylistVideos([]);
    setSelectedVideos([]);
    setPlayingVideoUrl(null);
    setMessage('جارٍ البحث عن الفيديوهات...');

    try {
      // Call the backend API for search or playlist fetching
      // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
      const response = await fetch(`http://localhost:5000/search-or-playlist?query=${encodeURIComponent(query)}`);
      const data = await response.json();

      const isPlaylistUrl = query.includes('youtube.com/playlist?list=');

      if (isPlaylistUrl) {
        setPlaylistVideos(data);
        setMessage(`تم العثور على ${data.length} فيديو في قائمة التشغيل.`);
      } else {
        setSearchResults(data);
        setMessage(`تم العثور على ${data.length} نتيجة بحث.`);
      }
      setCurrentPage(1); // Reset pagination
    } catch (error) {
      console.error('Error searching:', error);
      showNotification('حدث خطأ أثناء البحث أو جلب البيانات.', 'error');
      setMessage('حدث خطأ أثناء البحث أو جلب البيانات.');
    } finally {
      setIsLoading(false);
    }
  };

  // Checks if a video is currently selected
  const isSelected = (videoId) => selectedVideos.includes(videoId);

  // Toggles the selection status of a video
  const toggleVideoSelection = (videoId) => {
    setSelectedVideos(prevSelected =>
      prevSelected.includes(videoId)
        ? prevSelected.filter(id => id !== videoId)
        : [...prevSelected, videoId]
    );
  };

  // Selects all videos or deselects all if all are already selected
  const handleSelectAll = (videos) => {
    if (selectedVideos.length === videos.length) {
      setSelectedVideos([]);
    } else {
      setSelectedVideos(videos.map(video => video.id));
    }
  };

  // Clears the search query and results
  const clearSearch = () => {
    setQuery('');
    setSearchResults([]);
    setPlaylistVideos([]);
    setMessage('أدخل رابط فيديو، رابط قائمة تشغيل أو كلمة بحث. يدعم الآن منصات أخرى غير يوتيوب!');
  };

  // --- Download Management Functions (المتبقية) ---

  // Adds a single video to the download queue
  const downloadSingleVideo = (video) => {
    if (video) {
      setDownloadQueue(prevQueue => [...prevQueue, { ...video, format: downloadFormat, quality: downloadQuality }]);
      showNotification(`تمت إضافة ${video.title} إلى قائمة الانتظار.`, 'info');
    }
  };

  // Adds all selected videos to the download queue for individual downloads
  const downloadSelectedVideosIndividually = () => {
    if (selectedVideos.length === 0) {
      showNotification('الرجاء تحديد فيديوهات للتحميل.', 'warning');
      return;
    }

    const sourceVideos = searchResults.length > 0 ? searchResults : playlistVideos;
    const videosToDownload = sourceVideos
      .filter(video => selectedVideos.includes(video.id))
      .map(video => ({ ...video, format: downloadFormat, quality: downloadQuality }));

    setDownloadQueue(prevQueue => [...prevQueue, ...videosToDownload]);
    showNotification(`تمت إضافة ${videosToDownload.length} فيديو إلى قائمة الانتظار.`, 'info');
  };

  // Initiates a batch download as a ZIP file
  const downloadBatchAsZip = async () => {
    if (selectedVideos.length === 0) {
      showNotification('الرجاء تحديد فيديوهات للتحميل.', 'warning');
      return;
    }

    const downloadId = Date.now(); // Unique ID for the batch download
    setDownloads(prev => ({
      ...prev,
      [downloadId]: {
        isBatch: true,
        status: 'in_progress',
        message: 'جارٍ تجهيز الملف المضغوط...',
        progress: 0,
        url: ''
      }
    }));

    try {
      // API call to start the ZIP batch process
      // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
      const response = await fetch('http://localhost:5000/download-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoIds: selectedVideos,
          format: downloadFormat,
          quality: downloadQuality
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'فشل إنشاء الملف المضغوط على الخادم.');
      }

      const data = await response.json();

      // Update status to completed and provide the download link
      setDownloads(prev => ({
        ...prev,
        [downloadId]: {
          ...prev[downloadId],
          status: 'completed',
          message: 'اكتمل إنشاء الملف المضغوط. اضغط على الرابط للتحميل.',
          url: data.url
        }
      }));
      showNotification('تم تجهيز الملف المضغوط. سيبدأ التحميل تلقائيًا.', 'success');
      // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
      window.location.href = `http://localhost:5000${data.url}`; // Trigger browser download

    } catch (error) {
      console.error('Error during batch download:', error);
      // Update status to failed
      setDownloads(prev => ({
        ...prev,
        [downloadId]: {
          ...prev[downloadId],
          status: 'failed',
          message: `خطأ: ${error.message}`
        }
      }));
      showNotification(`فشل تحميل الدفعة كملف مضغوط.`, 'error');
    }
  };

  // Cancels a currently running download process on the server
  const cancelDownload = async (downloadId) => {
    try {
      // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
      const response = await fetch(`http://localhost:5000/cancel-download/${downloadId}`);
      const data = await response.json();
      if (response.ok) {
        // Remove from UI upon successful cancellation
        setDownloads(prevDownloads => {
          const newDownloads = { ...prevDownloads };
          delete newDownloads[downloadId];
          return newDownloads;
        });
        showNotification(data.message, 'warning');
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Error cancelling download:', error);
      showNotification(`حدث خطأ أثناء إلغاء التنزيل: ${error.message}`, 'error');
    }
  };

  // Removes a video from the pending download queue
  const cancelFromQueue = (index) => {
    setDownloadQueue(prevQueue => {
      const newQueue = [...prevQueue];
      newQueue.splice(index, 1);
      return newQueue;
    });
    showNotification('تم إلغاء الفيديو من قائمة الانتظار.', 'warning');
  };

  // --- Media Player Functions ---

  // Fetches the preview URL for a video and starts the player
  const playMedia = async (video) => {
    try {
      setPlayingVideoUrl(null);
      setMediaType('');
      showNotification('جارٍ جلب رابط المعاينة...', 'info');

      // NOTE: يجب تحديث هذا الرابط ليناسب استضافتك الخلفية (backend)
      const previewUrl = `http://localhost:5000/preview?url=${encodeURIComponent(video.url)}`;
      const response = await fetch(previewUrl);

      if (response.ok) {
        setPlayingVideoUrl(previewUrl);
        // Determine media type based on duration (N/A suggests audio only)
        const type = video.duration === 'N/A' ? 'audio' : 'video';
        setMediaType(type);
        showNotification(`بدأ تشغيل ${type === 'audio' ? 'المقطع الصوتي' : 'الفيديو'}`, 'success');
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error);
      }
    } catch (error) {
      console.error('Error getting preview URL:', error);
      showNotification('فشل في جلب رابط المعاينة.', 'error');
    }
  };

  // Closes the media player
  const closePlayer = () => {
    setPlayingVideoUrl(null);
    setMediaType('');
  };

  // --- Auth Handler ---

  // Clears local storage and redirects user to login
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setIsLoggedIn(false);
    setUsername('');
    showNotification('تم تسجيل الخروج بنجاح.', 'info');
    navigate('/login');
  };

  // --- Derived State and Pagination Logic ---

  const videosToDisplay = searchResults.length > 0 ? searchResults : playlistVideos;
  const indexOfLastVideo = currentPage * videosPerPage;
  const indexOfFirstVideo = indexOfLastVideo - videosPerPage;
  const currentVideos = videosToDisplay.slice(indexOfFirstVideo, indexOfLastVideo);
  const totalPages = Math.ceil(videosToDisplay.length / videosPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  const downloadsInProgress = Object.keys(downloads).length > 0;
  const queueHasItems = downloadQueue.length > 0;
  const isDownloadManagerVisible = downloadsInProgress || queueHasItems;
  // Exclude the currently processing item (downloadQueue[0]) if a download is active
  const downloadQueueForDisplay = downloadQueue.slice(downloadsInProgress ? 1 : 0);

  // --- Component Render ---
  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors duration-300">
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar
        newestOnTop={false}
        closeOnClick
        rtl
        pauseOnFocusLoss
        draggable
        pauseOnHover
        transition={Flip}
        toastClassName="rounded-lg shadow-lg"
        bodyClassName="text-sm font-medium"
      />

      <Routes>
        <Route path="/login" element={<Login setIsLoggedIn={setIsLoggedIn} setUsername={setUsername} />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={
          isLoggedIn ? (
            <div className="container mx-auto p-4 md:p-8 max-w-5xl">
              {/* Header Component (Branding, User Info, Theme/Logout Controls) */}
              <header className="bg-gradient-to-r from-indigo-500 to-blue-500 dark:from-indigo-700 dark:to-blue-700 text-white p-6 rounded-2xl shadow-metaphysical dark:shadow-metaphysical-dark mb-8 flex flex-col md:flex-row items-center justify-between relative overflow-hidden">
                <div className="absolute inset-0 bg-pattern opacity-10"></div> {/* Metaphysical pattern for styling */}

                {/* 1. Application Title (يظهر أولاً على الموبايل) */}
                <div className="relative z-10 text-center md:text-right w-full md:w-auto mb-4 md:mb-0">
                  <h1 className="text-4xl font-extrabold drop-shadow-lg mb-1"> سكوب دونلودر</h1> {/* تقليل المسافة العمودية */}
                  {/* تقليل حجم الخط للموبايل واستخدام <br> لإجبار سطر جديد */}
                  <p className="text-md md:text-lg font-light">
                    ابحث عن فيديوهاتك المفضلة بلا عوائق،
                    <br className="md:hidden" />
                    <br />
                    وقم بتحميلها مباشرة كملف صوتي MP3 نقي أو فيديو MP4 عالي الجودة.
                  </p>
                </div>

                {/* 2. User/Control Panel (يظهر ثانياً على الموبايل) */}
                <div className="relative z-10 w-full md:w-auto flex justify-between items-center pt-3 border-t border-white/20 md:border-t-0 md:pt-0 md:space-x-reverse md:space-x-3">

                  {/* Username Display */}
                  {username && (
                    <span className="text-white text-base font-semibold flex items-center gap-1 order-1 md:order-none">
                      <UserIcon className="h-5 w-5" /> {username}
                    </span>
                  )}

                  {/* Action Buttons (Home, Theme Toggle, Logout) */}
                  <div className="flex items-center space-x-3 space-x-reverse order-2 md:order-none">
                    <button
                      onClick={() => navigate('/')}
                      className="p-3 rounded-full bg-white bg-opacity-20 hover:bg-opacity-30 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white"
                      title="الرئيسية"
                    >
                      <HomeIcon className="h-6 w-6 text-white" />
                    </button>
                    <button
                      onClick={() => setIsDarkMode(!isDarkMode)}
                      className="p-3 rounded-full bg-white bg-opacity-20 hover:bg-opacity-30 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white"
                      title={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
                    >
                      {isDarkMode ? <SunIcon className="h-6 w-6 text-white" /> : <MoonIcon className="h-6 w-6 text-white" />}
                    </button>
                    <button
                      onClick={handleLogout}
                      className="p-3 rounded-full bg-danger-DEFAULT hover:bg-danger-dark transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-danger-DEFAULT"
                      title="تسجيل الخروج"
                    >
                      <ArrowRightOnRectangleIcon className="h-6 w-6 text-white" />
                    </button>
                  </div>
                </div>
              </header>

              {/* Download Manager Section */}
              {isDownloadManagerVisible && (
                <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-metaphysical dark:shadow-metaphysical-dark mb-8 transition-colors duration-300">
                  <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
                    <ArchiveBoxArrowDownIcon className="h-7 w-7 text-primary-DEFAULT" /> مدير التنزيلات
                  </h2>
                  {/* Active Downloads Status */}
                  {Object.entries(downloads).length > 0 && (
                    <div className="space-y-4 mb-4">
                      {Object.entries(downloads).map(([key, download]) => (
                        <div key={key} className={`p-4 rounded-lg border ${download.status === 'completed' ? 'border-accent-DEFAULT bg-accent-DEFAULT bg-opacity-10' : download.status === 'failed' ? 'border-danger-DEFAULT bg-danger-DEFAULT bg-opacity-10' : 'border-blue-400 bg-blue-400 bg-opacity-10'} transition-all duration-300`}>
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
                              {download.isBatch ? 'تحميل دفعة (ZIP)' : download.title}
                            </h3>
                            <div className="flex items-center space-x-2 space-x-reverse text-sm text-gray-600 dark:text-gray-300">
                              {download.fileSize && <span className="px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded-md">{download.fileSize}</span>}
                              {download.format && <span className="px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded-md">{download.format.toUpperCase()}</span>}
                            </div>
                          </div>
                          {/* In-Progress UI */}
                          {download.status === 'in_progress' && (
                            <div className="relative pt-1">
                              <div className="flex mb-2 items-center justify-between">
                                <div>
                                  <span className="text-xs font-semibold inline-block py-1 px-2 uppercase rounded-full text-blue-600 bg-blue-200 dark:text-blue-200 dark:bg-blue-600">
                                    جارٍ التنزيل
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="text-xs font-semibold inline-block text-blue-600 dark:text-blue-200">
                                    {download.progress.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                              {/* Progress Bar */}
                              <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-blue-200 dark:bg-blue-600">
                                <div style={{ width: `${download.progress || 0}%` }} className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-blue-500 dark:bg-blue-400 transition-all duration-500 ease-out"></div>
                              </div>
                              <button
                                onClick={() => cancelDownload(key)}
                                className="mt-2 px-4 py-2 bg-danger-DEFAULT text-white rounded-md hover:bg-danger-dark transition-colors duration-300 text-sm"
                              >
                                إلغاء
                              </button>
                            </div>
                          )}
                          {/* Completed UI */}
                          {download.status === 'completed' && (
                            <div className="flex items-center justify-between">
                              <p className="text-accent-DEFAULT font-semibold flex items-center gap-1">
                                <CheckCircleIcon className="h-5 w-5" /> اكتمل التحميل.
                              </p>
                              {/* Final Download Link */}
                              <a
                                href={download.fileUrl}
                                className="px-4 py-2 bg-accent-DEFAULT text-white rounded-md hover:bg-accent-dark transition-colors duration-300 text-sm"
                                download
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                تنزيل الملف
                              </a>
                            </div>
                          )}
                          {/* Failed UI */}
                          {download.status === 'failed' && (
                            <p className="text-danger-DEFAULT font-semibold flex items-center gap-1">
                              <ExclamationTriangleIcon className="h-5 w-5" /> فشل التحميل: {download.error || 'خطأ غير معروف.'}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Empty State for Manager */}
                  {!downloadsInProgress && !queueHasItems && (
                    <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                      <InformationCircleIcon className="h-8 w-8 mx-auto mb-2" />
                      <p>لا يوجد أي تنزيلات قيد التقدم أو في قائمة الانتظار.</p>
                    </div>
                  )}

                  {/* Download Queue List */}
                  {queueHasItems && (
                    <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-4">
                      <div className="flex items-center justify-between cursor-pointer" onClick={() => setShowQueue(!showQueue)}>
                        <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                          <ClipboardDocumentListIcon className="h-6 w-6 text-secondary-DEFAULT" /> قائمة الانتظار ({downloadQueueForDisplay.length})
                        </h3>
                        {/* Queue Toggle Button */}
                        <button className="p-2 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-300">
                          {showQueue ? <ChevronUpIcon className="h-5 w-5" /> : <ChevronDownIcon className="h-5 w-5" />}
                        </button>
                      </div>
                      {/* Collapsible Queue Content */}
                      <div className={`overflow-hidden transition-all duration-500 ease-in-out ${showQueue ? 'max-h-96 opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
                        <ul className="space-y-2">
                          {downloadQueueForDisplay.map((video, index) => (
                            <li key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-md shadow-sm">
                              <span className="text-gray-700 dark:text-gray-200 font-medium truncate">{video.title}</span>
                              <div className="flex items-center space-x-2 space-x-reverse text-sm text-gray-500 dark:text-gray-400">
                                <span className="px-2 py-1 bg-gray-100 dark:bg-gray-600 rounded-md">{downloadFormat.toUpperCase()}</span>
                                <button
                                  // Adjust index based on whether a download is currently running
                                  onClick={() => cancelFromQueue(index + (downloadsInProgress ? 1 : 0))}
                                  className="p-1 bg-danger-DEFAULT text-white rounded-full hover:bg-danger-dark transition-colors duration-300"
                                  title="إلغاء من قائمة الانتظار"
                                >
                                  <XMarkIcon className="h-4 w-4" />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Video Player Modal */}
              {playingVideoUrl && (
                <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
                  <div className="relative bg-gray-900 rounded-lg shadow-2xl p-4 max-w-3xl w-full">
                    <button
                      onClick={closePlayer}
                      className="absolute top-2 right-2 p-2 rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <XMarkIcon className="h-6 w-6" />
                    </button>
                    {/* Render Video or Audio Player based on mediaType */}
                    {mediaType === 'video' ? (
                      <video width="100%" controls autoPlay className="rounded-md">
                        <source src={playingVideoUrl} type="video/mp4" />
                        المتصفح لا يدعم مشغل الفيديو.
                      </video>
                    ) : (
                      <audio controls autoPlay className="w-full rounded-md">
                        <source src={playingVideoUrl} type="audio/mpeg" />
                        المتصفح لا يدعم مشغل الصوت.
                      </audio>
                    )}
                  </div>
                </div>
              )}

              {/* Search Form Section */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-metaphysical dark:shadow-metaphysical-dark mb-8 transition-colors duration-300">
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">البحث أو الرابط</h2>
                <form onSubmit={handleSearchOrPlaylist} className="flex gap-4">
                  {/* Search Input Field */}
                  <div className="relative flex-grow">
                    <input
                      type="text"
                      className="w-full p-3 pr-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
                      placeholder="ابحث أو أدخل رابط فيديو/قائمة تشغيل"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {/* Search Icon (left side in RTL) */}
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                    {/* Clear Search Button (right side in RTL) */}
                    {query && (
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 rounded-full text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors duration-300"
                        onClick={clearSearch}
                        title="مسح البحث"
                      >
                        <XMarkIcon className="h-5 w-5" />
                      </button>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className="px-6 py-3 bg-gradient-to-r from-indigo-500 to-blue-500 text-white rounded-lg font-semibold hover:opacity-90 transition-opacity duration-300 shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 flex items-center justify-center gap-2"
                    disabled={isLoading}
                  >
                    {/* Loading Spinner or Search Icon */}
                    {isLoading ? (
                      <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    ) : (
                      <MagnifyingGlassIcon className="h-5 w-5" />
                    )}
                    {isLoading ? 'جارٍ البحث...' : 'بحث '}
                  </button>

                </form>
                {/* Clipboard URL Prompt */}
                {clipboardContent && query !== clipboardContent && (
                  <button
                    type="button"
                    className="mt-4 w-full sm:w-auto px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-lg font-semibold hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-300 shadow-sm flex items-center justify-center gap-2"
                    onClick={() => setQuery(clipboardContent)}
                  >
                    <ClipboardDocumentListIcon className="h-5 w-5" /> استخدام الرابط المنسوخ
                  </button>
                )}
              </div>

              {/* Download Options Section (Visible after search) */}
              {(searchResults.length > 0 || playlistVideos.length > 0) && (
                <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-metaphysical dark:shadow-metaphysical-dark mb-8 transition-colors duration-300">
                  <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-4">خيارات التنزيل</h2>
                  <div className="flex flex-col md:flex-row md:items-center gap-6 mb-6">
                    {/* Format Selection (MP3/MP4) */}
                    <div className="flex-shrink-0">
                      <label className="block text-gray-700 dark:text-gray-200 font-medium mb-2">الصيغة:</label>
                      <div className="flex gap-4">
                        <label className="inline-flex items-center">
                          <input
                            type="radio"
                            name="format"
                            value="mp3"
                            checked={downloadFormat === 'mp3'}
                            onChange={() => setDownloadFormat('mp3')}
                            className="form-radio h-5 w-5 text-blue-600 dark:text-blue-400 transition-colors duration-300"
                          />
                          <span className="ml-2 text-gray-700 dark:text-gray-200">MP3</span>
                        </label>
                        <label className="inline-flex items-center">
                          <input
                            type="radio"
                            name="format"
                            value="mp4"
                            checked={downloadFormat === 'mp4'}
                            onChange={() => setDownloadFormat('mp4')}
                            className="form-radio h-5 w-5 text-blue-600 dark:text-blue-400 transition-colors duration-300"
                          />
                          <span className="ml-2 text-gray-700 dark:text-gray-200">MP4</span>
                        </label>
                      </div>
                    </div>

                    {/* Quality Selection (Only for MP4) */}
                    {downloadFormat === 'mp4' && (
                      <div className="flex-shrink-0">
                        <label className="block text-gray-700 dark:text-gray-200 font-medium mb-2">الجودة:</label>
                        <select
                          value={downloadQuality}
                          onChange={(e) => setDownloadQuality(e.target.value)}
                          className="block w-full p-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 shadow-sm"
                        >
                          <option value="best">الأفضل</option>
                          <option value="1080">1080p</option>
                          <option value="720">720p</option>
                          <option value="480">480p</option>
                          <option value="360">360p</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Batch Download Actions */}
                  <div className="flex flex-col sm:flex-row gap-4 mt-6 border-t border-gray-200 dark:border-gray-700 pt-6">
                    {/* Individual Download Button */}
                    <button
                      onClick={downloadSelectedVideosIndividually}
                      disabled={selectedVideos.length === 0}
                      className="flex-1 px-6 py-3 bg-gray-50 dark:bg-gray-700 rounded-lg font-semibold hover:bg-secondary-dark transition-colors duration-300 shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <ArrowDownTrayIcon className="h-5 w-5" /> تحميل الفيديوهات المحددة (منفرد)
                    </button>
                    {/* ZIP Batch Download Button */}
                    <button
                      onClick={downloadBatchAsZip}
                      disabled={selectedVideos.length === 0}
                      className="flex-1 px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors duration-300 shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <ArchiveBoxArrowDownIcon className="h-5 w-5" /> تحميل الفيديوهات المحددة كحزمة (ZIP)
                    </button>
                  </div>
                </div>
              )}

              {/* Video List Section */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-metaphysical dark:shadow-metaphysical-dark transition-colors duration-300">
                {message && <p className="text-center text-gray-600 dark:text-gray-300 mb-6">{message}</p>}
                {(searchResults.length > 0 || playlistVideos.length > 0) && (
                  <div className="flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
                    {/* Select All Button */}
                    <button
                      onClick={() => {
                        const videos = searchResults.length > 0 ? searchResults : playlistVideos;
                        handleSelectAll(videos);
                      }}
                      className="px-6 py-3 bg-gray-50 dark:bg-gray-700 rounded-lg font-semibold hover:bg-secondary-dark transition-colors duration-300 shadow-md"
                    >
                      تحديد الكل
                    </button>
                    <p className="text-gray-700 dark:text-gray-200 font-medium">تم تحديد {selectedVideos.length} فيديو</p>
                  </div>
                )}
                {/* Video Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {currentVideos.map((video) => (
                    <div
                      key={video.id}
                      // Apply selection ring on click and hover effect
                      className={`relative bg-gray-50 dark:bg-gray-700 rounded-lg shadow-md overflow-hidden cursor-pointer transform transition-all duration-300 hover:scale-105 ${isSelected(video.id) ? 'ring-4 ring-blue-500 dark:ring-blue-400' : ''}`}
                      onClick={() => toggleVideoSelection(video.id)}
                    >
                      <div className="relative">
                        {/* Video Thumbnail */}
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-full h-40 object-cover rounded-t-lg"
                        />
                        {/* Selection Checkbox */}
                        <div className="absolute top-2 right-2">
                          <input
                            type="checkbox"
                            checked={isSelected(video.id)}
                            onChange={() => toggleVideoSelection(video.id)}
                            className="form-checkbox h-5 w-5 text-blue-600 dark:text-blue-400 rounded focus:ring-blue-500 dark:focus:ring-blue-400 transition-colors duration-300"
                            onClick={(e) => e.stopPropagation()} // Prevent card click from toggling checkbox
                          />
                        </div>
                        {/* Preview/Play Overlay Button */}
                        <div className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-300">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              playMedia(video);
                            }}
                            className="p-3 rounded-full bg-accent-DEFAULT text-white hover:bg-accent-dark transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-accent-DEFAULT"
                            title="معاينة"
                          >
                            <PlayIcon className="h-6 w-6" />
                          </button>
                        </div>
                      </div>
                      <div className="p-4">
                        {/* Video Metadata */}
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-1 truncate">{video.title}</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3 truncate">{video.channel}</p>
                        <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                          {/* Duration Display */}
                          <span className="flex items-center gap-1">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            {video.duration}
                          </span>
                          {/* File Size (if available) */}
                          {video.fileSize && (
                            <span className="flex items-center gap-1">
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                              </svg>
                              {video.fileSize}
                            </span>
                          )}
                        </div>
                        {/* Single Download Button (adds to queue) */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadSingleVideo(video);
                          }}
                          className="mt-4 w-full px-4 py-2 bg-blue-500 text-white rounded-md font-semibold hover:bg-blue-600 transition-colors duration-300 shadow-md flex items-center justify-center gap-2"
                        >
                          <ArrowDownTrayIcon className="h-5 w-5" /> تحميل
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex justify-center items-center gap-4 mt-8">
                    <button
                      onClick={() => paginate(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      السابق
                    </button>
                    <span className="text-gray-700 dark:text-gray-200">
                      صفحة {currentPage} من {totalPages}
                    </span>
                    <button
                      onClick={() => paginate(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      التالي
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null // Render nothing if not logged in and not on login/register page
        } />
      </Routes>
    </div>
  );
}

export default App;