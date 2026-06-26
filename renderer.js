console.log('🚀 Загрузка renderer.js...');

const io = require('socket.io-client');
const socket = io('http://localhost:3001', {
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5,
  transports: ['websocket', 'polling']
});

// ========== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ==========
let currentUser = null;
let currentChat = null;
let currentChatType = 'private';
let currentGroupId = null;
let localStream = null;
let remoteStream = null;
let peerConnection = null;
let isCallActive = false;
let callStartTime = null;
let callTimer = null;
let typingTimeout = null;
let currentTheme = 'dark';
let selectedAvatar = '👤';
let micHotkey = 'space';
let noiseReductionEnabled = true;

const iceServers = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// ========== ЭМОДЗИ ==========
const emojis = [
  '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂',
  '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
  '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪',
  '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨',
  '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥',
  '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕',
  '🤢', '🤮', '🤧', '🥵', '🥶', '😵', '🤯', '🤠',
  '🥳', '😎', '🤓', '🧐', '😕', '😟', '🙁', '☹️',
  '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨',
  '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞',
  '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '👍',
  '👎', '👏', '🙌', '👋', '🤝', '🙏', '✌️', '🤞',
  '🤟', '🤘', '🤙', '👌', '🤏', '👈', '👉', '❤️',
  '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💔',
  '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '🔥',
  '⭐', '🌟', '✨', '💫', '🎉', '🎊', '🎈'
];

// ========== ОБРАБОТКА ПОДКЛЮЧЕНИЯ К СЕРВЕРУ ==========
socket.on('connect', () => {
  console.log('✅ Подключено к серверу, Socket ID:', socket.id);
});

socket.on('connect_error', (error) => {
  console.error('❌ Ошибка подключения к серверу:', error);
  alert('Не удалось подключиться к серверу!\nПроверьте что сервер запущен на localhost:3001');
});

socket.on('disconnect', () => {
  console.warn('⚠️ Отключено от сервера');
});

socket.on('reconnect', (attemptNumber) => {
  console.log('🔄 Переподключение успешно, попытка:', attemptNumber);
});

// ========== ЖДЁМ ЗАГРУЗКИ DOM ==========
window.addEventListener('DOMContentLoaded', () => {
  console.log('✅ DOM загружен, инициализация элементов...');

  // ========== ЭЛЕМЕНТЫ DOM ==========
  const loginScreen = document.getElementById('login-screen');
  const mainScreen = document.getElementById('main-screen');
  const usernameInput = document.getElementById('username-input');
  const loginBtn = document.getElementById('login-btn');
  const currentUserEl = document.getElementById('current-user');
  const currentAvatarEl = document.getElementById('current-avatar');
  const usersList = document.getElementById('users-list');
  const groupsList = document.getElementById('groups-list');
  const messageInput = document.getElementById('message-input');
  const sendBtn = document.getElementById('send-btn');
  const messagesContainer = document.getElementById('messages-container');
  const chatUsername = document.getElementById('chat-username');
  const chatAvatar = document.getElementById('chat-avatar');
  const chatStatus = document.getElementById('chat-status');
  const typingIndicator = document.getElementById('typing-indicator');
  const voiceCallBtn = document.getElementById('voice-call-btn');
  const videoCallBtn = document.getElementById('video-call-btn');
  const groupCallBtn = document.getElementById('group-call-btn');
  const callScreen = document.getElementById('call-screen');
  const endCallBtn = document.getElementById('end-call-btn');
  const muteBtn = document.getElementById('mute-btn');
  const videoToggleBtn = document.getElementById('video-toggle-btn');
  const noiseReductionBtn = document.getElementById('noise-reduction-btn');
  const localVideo = document.getElementById('local-video');
  const remoteVideo = document.getElementById('remote-video');
  const volumeSlider = document.getElementById('volume-slider');
  const themeToggle = document.getElementById('theme-toggle');
  const settingsBtn = document.getElementById('settings-btn');
  const settingsModal = document.getElementById('settings-modal');
  const createGroupBtn = document.getElementById('create-group-btn');
  const createGroupModal = document.getElementById('create-group-modal');
  const emojiBtn = document.getElementById('emoji-btn');
  const emojiPicker = document.getElementById('emoji-picker');
  const callTimerEl = document.getElementById('call-timer');
  const notificationsContainer = document.getElementById('notifications-container');

  console.log('Элементы найдены:', { loginBtn, usernameInput, messageInput });

  // ========== ГЕНЕРАЦИЯ ПАНЕЛИ ЭМОДЗИ ==========
  const emojiGrid = document.getElementById('emoji-grid');
  emojis.forEach(emoji => {
    const emojiItem = document.createElement('div');
    emojiItem.className = 'emoji-item';
    emojiItem.textContent = emoji;
    emojiItem.addEventListener('click', () => {
      messageInput.value += emoji;
      messageInput.focus();
    });
    emojiGrid.appendChild(emojiItem);
  });

  // ========== ТЕМА ==========
  let savedTheme = localStorage.getItem('theme');
  if (!savedTheme) {
    savedTheme = 'dark';
    localStorage.setItem('theme', 'dark');
  }
  
  currentTheme = savedTheme;
  document.body.setAttribute('data-theme', currentTheme);
  themeToggle.textContent = currentTheme === 'dark' ? '🌙' : '☀️';
  console.log('🎨 Тема установлена:', currentTheme);

  themeToggle.addEventListener('click', () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', currentTheme);
    themeToggle.textContent = currentTheme === 'dark' ? '🌙' : '☀️';
    localStorage.setItem('theme', currentTheme);
    console.log('🎨 Тема изменена на:', currentTheme);
  });

  // ========== ВХОД В ПРИЛОЖЕНИЕ ==========
  loginBtn.addEventListener('click', () => {
    console.log('🔘 Кнопка входа нажата');
    const username = usernameInput.value.trim();
    console.log('Введённое имя:', username);

    if (username) {
      currentUser = username;
      socket.emit('register', username);
      loginScreen.classList.remove('active');
      mainScreen.classList.add('active');
      currentUserEl.textContent = username;
      currentAvatarEl.textContent = selectedAvatar;
      loadSettings();
      console.log('✅ Вход выполнен');
    } else {
      alert('Введите имя!');
    }
  });

  usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      loginBtn.click();
    }
  });

  // ========== ВКЛАДКИ ==========
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.getAttribute('data-tab');
      
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
      
      tab.classList.add('active');
      document.getElementById(`${tabName}-tab`).classList.add('active');
    });
  });

  // ========== СПИСОК ПОЛЬЗОВАТЕЛЕЙ ==========
  socket.on('users-update', (users) => {
    console.log('👥 Обновление списка пользователей:', users);
    usersList.innerHTML = '';
    users.forEach(user => {
      if (user.socketId !== socket.id) {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        userItem.dataset.socketId = user.socketId;
        userItem.dataset.username = user.username;
        userItem.innerHTML = `
          <div class="user-avatar">${user.avatar || '👤'}</div>
          <div class="user-info">
            <h4>${user.username}</h4>
            <p>онлайн</p>
          </div>
        `;
        userItem.addEventListener('click', () => openPrivateChat(user));
        usersList.appendChild(userItem);
      }
    });
  });

  // ========== СПИСОК ГРУПП ==========
  socket.on('groups-list', (groups) => {
    console.log('👥 Обновление списка групп:', groups);
    groupsList.innerHTML = '';
    groups.forEach(group => {
      const groupItem = document.createElement('div');
      groupItem.className = 'group-item';
      groupItem.dataset.groupId = group.id;
      groupItem.innerHTML = `
        <div class="group-avatar">👥</div>
        <div class="group-info">
          <h4>${group.name}</h4>
          <p>${group.member_count} участников</p>
        </div>
      `;
      groupItem.addEventListener('click', () => openGroupChat(group));
      groupsList.appendChild(groupItem);
    });
  });

  // ========== ОТКРЫТИЕ ПРИВАТНОГО ЧАТА ==========
  function openPrivateChat(user) {
    console.log('💬 Открытие чата с:', user.username);
    currentChat = user;
    currentChatType = 'private';
    currentGroupId = null;
    chatUsername.textContent = user.username;
    chatAvatar.textContent = user.avatar || '👤';
    chatStatus.textContent = 'онлайн';
    messagesContainer.innerHTML = '';
    
    groupCallBtn.classList.add('hidden');
    voiceCallBtn.classList.remove('hidden');
    videoCallBtn.classList.remove('hidden');
    
    socket.emit('get-messages', { username: user.username });
    
    document.querySelectorAll('.user-item').forEach(item => {
      item.classList.remove('active');
    });
    document.querySelector(`[data-socket-id="${user.socketId}"]`)?.classList.add('active');
  }

  // ========== ОТКРЫТИЕ ГРУППОВОГО ЧАТА ==========
  function openGroupChat(group) {
    console.log('👥 Открытие группового чата:', group.name);
    currentChat = group;
    currentChatType = 'group';
    currentGroupId = group.id;
    chatUsername.textContent = group.name;
    chatAvatar.textContent = '👥';
    chatStatus.textContent = `${group.member_count} участников`;
    messagesContainer.innerHTML = '';
    
    groupCallBtn.classList.remove('hidden');
    voiceCallBtn.classList.add('hidden');
    videoCallBtn.classList.add('hidden');
    
    socket.emit('join-group', group.id);
    socket.emit('get-messages', { chatId: group.id });
    
    document.querySelectorAll('.group-item').forEach(item => {
      item.classList.remove('active');
    });
    document.querySelector(`[data-group-id="${group.id}"]`)?.classList.add('active');
  }

  // ========== ИСТОРИЯ СООБЩЕНИЙ ==========
  socket.on('messages-history', (messages) => {
    console.log('📜 Получена история сообщений:', messages.length);
    messagesContainer.innerHTML = '';
    messages.forEach(msg => {
      const isSent = msg.from_user === currentUser;
      addMessage(msg.message, isSent, new Date(msg.timestamp));
    });
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });

  // ========== ОТПРАВКА СООБЩЕНИЙ ==========
  function sendMessage() {
    const message = messageInput.value.trim();
    console.log('📤 Отправка сообщения:', message);

    if (message && currentChat) {
      const data = { message: message };
      
      if (currentChatType === 'group') {
        data.chatId = currentGroupId;
      } else {
        data.to = currentChat.socketId;
      }
      
      socket.emit('send-message', data);
      addMessage(message, true);
      messageInput.value = '';
      
      socket.emit('typing-stop', data);
    }
  }

  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      sendMessage();
    }
  });

  // ========== СТАТУС "ПЕЧАТАЕТ" ==========
  messageInput.addEventListener('input', () => {
    if (!currentChat) return;
    
    const data = currentChatType === 'group' 
      ? { chatId: currentGroupId }
      : { to: currentChat.socketId };
    
    socket.emit('typing-start', data);
    
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      socket.emit('typing-stop', data);
    }, 2000);
  });

  socket.on('user-typing', (data) => {
    if (currentChatType === 'private' && currentChat && data.username === currentChat.username) {
      typingIndicator.classList.remove('hidden');
    } else if (currentChatType === 'group' && data.chatId === currentGroupId) {
      typingIndicator.textContent = `${data.username} печатает...`;
      typingIndicator.classList.remove('hidden');
    }
  });

  socket.on('user-stopped-typing', () => {
    typingIndicator.classList.add('hidden');
  });

  // ========== ПОЛУЧЕНИЕ СООБЩЕНИЙ ==========
  socket.on('receive-message', (data) => {
    console.log('📨 Получено сообщение:', data);
    const isCurrentChat = (currentChatType === 'private' && data.from === currentChat?.socketId) ||
                          (currentChatType === 'group' && data.chatId === currentGroupId);
    
    if (isCurrentChat) {
      addMessage(data.message, false);
    } else {
      showNotification({
        type: 'message',
        title: `Новое сообщение от ${data.fromUsername}`,
        body: data.message,
        from: data.fromUsername
      });
    }
  });

  // ========== ДОБАВЛЕНИЕ СООБЩЕНИЯ ==========
  function addMessage(text, isSent, timestamp = new Date()) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
    
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = text;
    
    const time = document.createElement('span');
    time.className = 'message-time';
    time.textContent = formatTime(timestamp);
    bubble.appendChild(time);
    
    messageDiv.appendChild(bubble);
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function formatTime(date) {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  // ========== ПАНЕЛЬ ЭМОДЗИ ==========
  emojiBtn.addEventListener('click', () => {
    emojiPicker.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) {
      emojiPicker.classList.add('hidden');
    }
  });

  // ========== СОЗДАНИЕ ГРУППЫ ==========
  createGroupBtn.addEventListener('click', () => {
    console.log('➕ Открытие модального окна создания группы');
    socket.emit('get-all-users');
    createGroupModal.classList.remove('hidden');
  });

  socket.on('all-users', (users) => {
    console.log('👥 Получен список всех пользователей:', users);
    const membersList = document.getElementById('group-members-list');
    membersList.innerHTML = '';
    
    users.forEach(user => {
      if (user.username !== currentUser) {
        const memberItem = document.createElement('div');
        memberItem.className = 'member-item';
        memberItem.innerHTML = `
          <input type="checkbox" id="member-${user.username}" value="${user.username}">
          <label for="member-${user.username}">
            <span>${user.avatar || '👤'}</span>
            <span>${user.username}</span>
          </label>
        `;
        membersList.appendChild(memberItem);
      }
    });
  });

  document.getElementById('create-group-submit-btn').addEventListener('click', () => {
    const groupName = document.getElementById('group-name-input').value.trim();
    const selectedMembers = Array.from(document.querySelectorAll('#group-members-list input:checked'))
      .map(input => input.value);
    
    console.log('📝 Создание группы:', groupName, 'Участники:', selectedMembers);

    if (groupName && selectedMembers.length > 0) {
      socket.emit('create-group', {
        name: groupName,
        members: selectedMembers
      });
      
      createGroupModal.classList.add('hidden');
      document.getElementById('group-name-input').value = '';
      
      showNotification({
        type: 'success',
        title: 'Группа создана',
        body: `Группа "${groupName}" успешно создана`
      });
    } else {
      alert('Введите название группы и выберите участников');
    }
  });

  // ========== АУДИО ЗВОНОК ==========
  voiceCallBtn.addEventListener('click', () => {
    console.log('📞 Аудио звонок');
    if (currentChat) {
      startCall(false);
    }
  });

  // ========== ВИДЕО ЗВОНОК ==========
  videoCallBtn.addEventListener('click', () => {
    console.log('📹 Видео звонок');
    if (currentChat) {
      startCall(true);
    }
  });

  // ========== ГРУППОВОЙ ЗВОНОК ==========
  groupCallBtn.addEventListener('click', () => {
    console.log('👥📞 Групповой звонок');
    if (currentGroupId) {
      startGroupCall();
    }
  });

  // ========== НАЧАЛО ЗВОНКА ==========
  async function startCall(withVideo) {
    console.log('🔊 Начало звонка, видео:', withVideo);
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: withVideo,
        audio: {
          echoCancellation: true,
          noiseSuppression: noiseReductionEnabled,
          autoGainControl: true
        }
      });
      
      localVideo.srcObject = localStream;
      
      if (!withVideo) {
        localVideo.style.display = 'none';
        videoToggleBtn.style.display = 'none';
      } else {
        localVideo.style.display = 'block';
        videoToggleBtn.style.display = 'block';
      }
      
      peerConnection = new RTCPeerConnection(iceServers);
      
      localStream.getTracks().forEach(track => {
        peerConnection.addTrack(track, localStream);
      });
      
      peerConnection.ontrack = (event) => {
        console.log('📡 Получен удалённый поток');
        remoteStream = event.streams[0];
        remoteVideo.srcObject = remoteStream;
      };
      
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('ice-candidate', {
            to: currentChat.socketId,
            candidate: event.candidate
          });
        }
      };
      
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      
      socket.emit('call-user', {
        to: currentChat.socketId,
        offer: offer,
        withVideo: withVideo
      });
      
      callScreen.classList.remove('hidden');
      isCallActive = true;
      document.getElementById('call-username').textContent = currentChat.username;
      document.getElementById('call-status').textContent = 'Звоним...';
      
            console.log('✅ Звонок инициирован');
      
    } catch (error) {
      console.error('❌ Ошибка доступа к медиа:', error);
      alert('Не удалось получить доступ к камере/микрофону');
    }
  }

  // ========== ВХОДЯЩИЙ ЗВОНОК ==========
  socket.on('call-made', async (data) => {
    console.log('📞 Входящий звонок от:', data.fromUsername);
    
    showNotification({
      type: 'call',
      title: '📞 Входящий звонок',
      body: `${data.fromUsername} звонит вам`,
      actions: [
        {
          text: 'Принять',
          callback: async () => {
            try {
              localStream = await navigator.mediaDevices.getUserMedia({
                video: data.withVideo || false,
                audio: {
                  echoCancellation: true,
                  noiseSuppression: noiseReductionEnabled,
                  autoGainControl: true
                }
              });
              
              localVideo.srcObject = localStream;
              
              if (!data.withVideo) {
                localVideo.style.display = 'none';
                videoToggleBtn.style.display = 'none';
              }
              
              peerConnection = new RTCPeerConnection(iceServers);
              
              localStream.getTracks().forEach(track => {
                peerConnection.addTrack(track, localStream);
              });
              
              peerConnection.ontrack = (event) => {
                remoteStream = event.streams[0];
                remoteVideo.srcObject = remoteStream;
              };
              
              peerConnection.onicecandidate = (event) => {
                if (event.candidate) {
                  socket.emit('ice-candidate', {
                    to: data.from,
                    candidate: event.candidate
                  });
                }
              };
              
              await peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
              const answer = await peerConnection.createAnswer();
              await peerConnection.setLocalDescription(answer);
              
              socket.emit('make-answer', {
                to: data.from,
                answer: answer
              });
              
              callScreen.classList.remove('hidden');
              isCallActive = true;
              document.getElementById('call-username').textContent = data.fromUsername;
              document.getElementById('call-status').textContent = 'Соединение установлено';
              startCallTimer();
              
              console.log('✅ Звонок принят');
              
            } catch (error) {
              console.error('❌ Ошибка при ответе на звонок:', error);
              alert('Не удалось ответить на звонок');
            }
          }
        },
        {
          text: 'Отклонить',
          callback: () => {
            socket.emit('reject-call', { to: data.from });
            console.log('❌ Звонок отклонён');
          }
        }
      ]
    });
  });

  // ========== ОТВЕТ НА ЗВОНОК ==========
  socket.on('answer-made', async (data) => {
    console.log('✅ Получен ответ на звонок');
    await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
    document.getElementById('call-status').textContent = 'Соединение установлено';
    startCallTimer();
  });

  // ========== ICE CANDIDATE ==========
  socket.on('ice-candidate', async (data) => {
    try {
      if (peerConnection) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
        console.log('✅ ICE candidate добавлен');
      }
    } catch (error) {
      console.error('❌ Ошибка добавления ICE candidate:', error);
    }
  });

  // ========== ОТКЛОНЕНИЕ ЗВОНКА ==========
  socket.on('call-rejected', (data) => {
    console.log('❌ Звонок отклонён:', data.from);
    alert(`${data.from} отклонил звонок`);
    endCall();
  });

  // ========== ЗАВЕРШЕНИЕ ЗВОНКА ==========
  endCallBtn.addEventListener('click', () => {
    console.log('📵 Завершение звонка');
    socket.emit('end-call', { to: currentChat?.socketId });
    endCall();
  });

  socket.on('call-ended', () => {
    console.log('📵 Звонок завершён другой стороной');
    endCall();
  });

  function endCall() {
    if (peerConnection) {
      peerConnection.close();
      peerConnection = null;
    }
    
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      localStream = null;
    }
    
    if (remoteStream) {
      remoteStream = null;
    }
    
    callScreen.classList.add('hidden');
    isCallActive = false;
    
    if (callTimer) {
      clearInterval(callTimer);
      callTimer = null;
    }
    
    callStartTime = null;
    callTimerEl.textContent = '00:00';
    
    localVideo.style.display = 'block';
    videoToggleBtn.style.display = 'block';
    
    console.log('✅ Звонок завершён и очищен');
  }

  // ========== ТАЙМЕР ЗВОНКА ==========
  function startCallTimer() {
    callStartTime = Date.now();
    callTimer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
      const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
      const seconds = (elapsed % 60).toString().padStart(2, '0');
      callTimerEl.textContent = `${minutes}:${seconds}`;
    }, 1000);
  }

  // ========== УПРАВЛЕНИЕ МИКРОФОНОМ ==========
  let isMuted = false;

  muteBtn.addEventListener('click', () => {
    toggleMute();
  });

  function toggleMute() {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        isMuted = !audioTrack.enabled;
        muteBtn.classList.toggle('active', isMuted);
        muteBtn.textContent = isMuted ? '🔇' : '🎤';
        console.log('🎤 Микрофон:', isMuted ? 'выключен' : 'включён');
      }
    }
  }

  // ========== ГОРЯЧИЕ КЛАВИШИ ДЛЯ МИКРОФОНА ==========
  document.addEventListener('keydown', (e) => {
    if (!isCallActive) return;
    
    const key = e.key.toLowerCase();
    if ((micHotkey === 'space' && key === ' ') ||
        (micHotkey === 'ctrl' && e.ctrlKey) ||
        (micHotkey === 'shift' && e.shiftKey) ||
        (micHotkey === 'alt' && e.altKey)) {
      e.preventDefault();
      toggleMute();
    }
  });

  // ========== УПРАВЛЕНИЕ ВИДЕО ==========
  let isVideoEnabled = true;

  videoToggleBtn.addEventListener('click', () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        isVideoEnabled = videoTrack.enabled;
        videoToggleBtn.classList.toggle('active', !isVideoEnabled);
        videoToggleBtn.textContent = isVideoEnabled ? '📹' : '📷';
        console.log('📹 Видео:', isVideoEnabled ? 'включено' : 'выключено');
      }
    }
  });

  // ========== РЕГУЛИРОВКА ГРОМКОСТИ ==========
  volumeSlider.addEventListener('input', (e) => {
    if (remoteVideo) {
      remoteVideo.volume = e.target.value / 100;
      console.log('🔊 Громкость:', e.target.value);
    }
  });

  // ========== ШУМОПОДАВЛЕНИЕ ==========
  noiseReductionBtn.addEventListener('click', () => {
    noiseReductionEnabled = !noiseReductionEnabled;
    noiseReductionBtn.classList.toggle('active', noiseReductionEnabled);
    
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.applyConstraints({
          noiseSuppression: noiseReductionEnabled,
          echoCancellation: true,
          autoGainControl: true
        });
      }
    }
    
    localStorage.setItem('noiseReduction', noiseReductionEnabled);
    console.log('🔇 Шумоподавление:', noiseReductionEnabled ? 'включено' : 'выключено');
  });

  // ========== ГРУППОВОЙ ЗВОНОК ==========
  async function startGroupCall() {
    console.log('👥📞 Начало группового звонка');
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: {
          echoCancellation: true,
          noiseSuppression: noiseReductionEnabled,
          autoGainControl: true
        }
      });
      
      localVideo.srcObject = localStream;
      localVideo.style.display = 'none';
      videoToggleBtn.style.display = 'none';
      
      socket.emit('start-group-call', { groupId: currentGroupId });
      
      callScreen.classList.remove('hidden');
      isCallActive = true;
      document.getElementById('call-username').textContent = currentChat.name;
      document.getElementById('call-status').textContent = 'Групповой звонок';
      startCallTimer();
      
      console.log('✅ Групповой звонок начат');
      
    } catch (error) {
      console.error('❌ Ошибка группового звонка:', error);
      alert('Не удалось начать групповой звонок');
    }
  }

  // ========== ВХОДЯЩИЙ ГРУППОВОЙ ЗВОНОК ==========
  socket.on('group-call-started', (data) => {
    console.log('👥📞 Начался групповой звонок в группе');
    showNotification({
      type: 'call',
      title: '👥 Групповой звонок',
      body: `${data.from} начал звонок в группе`,
      actions: [
        {
          text: 'Присоединиться',
          callback: () => joinGroupCall(data.groupId)
        },
        {
          text: 'Отклонить',
          callback: () => {}
        }
      ]
    });
  });

  async function joinGroupCall(groupId) {
    console.log('👥 Присоединение к групповому звонку');
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: {
          echoCancellation: true,
          noiseSuppression: noiseReductionEnabled,
          autoGainControl: true
        }
      });
      
      socket.emit('join-group-call', { groupId: groupId });
      
      callScreen.classList.remove('hidden');
      isCallActive = true;
      
      console.log('✅ Присоединён к групповому звонку');
      
    } catch (error) {
      console.error('❌ Ошибка присоединения к звонку:', error);
    }
  }

  // ========== УВЕДОМЛЕНИЯ ==========
  socket.on('notification', (data) => {
    showNotification(data);
  });

  function showNotification(data) {
    console.log('🔔 Показ уведомления:', data);
    const notification = document.createElement('div');
    notification.className = 'notification';
    
    const header = document.createElement('div');
    header.className = 'notification-header';
    
    const title = document.createElement('span');
    title.className = 'notification-title';
    title.textContent = data.title || (data.type === 'call' ? '📞 Входящий звонок' : '💬 Новое сообщение');
    
    const time = document.createElement('span');
    time.className = 'notification-time';
    time.textContent = formatTime(new Date());
    
    header.appendChild(title);
    header.appendChild(time);
    
    const body = document.createElement('div');
    body.className = 'notification-body';
    body.textContent = data.body || data.message;
    
    notification.appendChild(header);
    notification.appendChild(body);
    
    if (data.actions) {
      const actionsDiv = document.createElement('div');
      actionsDiv.className = 'notification-actions';
      
      data.actions.forEach(action => {
        const btn = document.createElement('button');
        btn.className = `notification-btn ${action.text === 'Присоединиться' || action.text === 'Принять' ? 'accept' : 'reject'}`;
        btn.textContent = action.text;
        btn.addEventListener('click', () => {
          action.callback();
          notification.remove();
        });
        actionsDiv.appendChild(btn);
      });
      
      notification.appendChild(actionsDiv);
    } else {
      notification.addEventListener('click', () => notification.remove());
    }
    
    notificationsContainer.appendChild(notification);
    
    if (!data.actions) {
      setTimeout(() => {
        if (notification.parentElement) {
          notification.remove();
        }
      }, 5000);
    }
    
    if (Notification.permission === 'granted') {
      new Notification(data.title || 'Gavno', {
        body: data.body || data.message,
        icon: 'icon.png'
      });
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  }

  // ========== НАСТРОЙКИ ==========
  settingsBtn.addEventListener('click', () => {
    console.log('⚙️ Открытие настроек');
    settingsModal.classList.remove('hidden');
    document.getElementById('settings-username').value = currentUser;
    
    document.querySelectorAll('.avatar-option').forEach(btn => {
      btn.classList.remove('selected');
      if (btn.dataset.avatar === selectedAvatar) {
        btn.classList.add('selected');
      }
    });
  });

  document.querySelectorAll('.close-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.closest('.modal').classList.add('hidden');
    });
  });

  document.querySelectorAll('.avatar-option').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedAvatar = btn.dataset.avatar;
      console.log('👤 Выбран аватар:', selectedAvatar);
    });
  });

  document.getElementById('mic-hotkey').addEventListener('change', (e) => {
    micHotkey = e.target.value;
    console.log('⌨️ Горячая клавиша:', micHotkey);
  });

  document.getElementById('save-settings-btn').addEventListener('click', () => {
    console.log('💾 Сохранение настроек');
    const newUsername = document.getElementById('settings-username').value.trim();
    
    if (newUsername && newUsername !== currentUser) {
      currentUser = newUsername;
      currentUserEl.textContent = newUsername;
      socket.emit('update-profile', { username: newUsername, avatar: selectedAvatar });
    }
    
    currentAvatarEl.textContent = selectedAvatar;
    socket.emit('update-profile', { avatar: selectedAvatar });
    
    const noiseReductionCheckbox = document.getElementById('noise-reduction-enabled');
    noiseReductionEnabled = noiseReductionCheckbox.checked;
    
    saveSettings();
    settingsModal.classList.add('hidden');
    
    showNotification({
      type: 'success',
      title: 'Настройки сохранены',
      body: 'Ваши настройки успешно обновлены'
    });
  });

  function saveSettings() {
    localStorage.setItem('settings', JSON.stringify({
      avatar: selectedAvatar,
      micHotkey: micHotkey,
      noiseReduction: noiseReductionEnabled,
      theme: currentTheme
    }));
    console.log('💾 Настройки сохранены в localStorage');
  }

  function loadSettings() {
    const saved = localStorage.getItem('settings');
    if (saved) {
      const settings = JSON.parse(saved);
      selectedAvatar = settings.avatar || '👤';
      micHotkey = settings.micHotkey || 'space';
      noiseReductionEnabled = settings.noiseReduction !== false;
      
      currentAvatarEl.textContent = selectedAvatar;
      document.getElementById('mic-hotkey').value = micHotkey;
      document.getElementById('noise-reduction-enabled').checked = noiseReductionEnabled;
      
      console.log('✅ Настройки загружены из localStorage');
    }
  }

  document.getElementById('search-input').addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    console.log('🔍 Поиск:', query);
    
    document.querySelectorAll('.user-item, .group-item').forEach(item => {
      const username = item.dataset.username || item.querySelector('h4').textContent;
      item.style.display = username.toLowerCase().includes(query) ? 'flex' : 'none';
    });
  });

  socket.on('profile-updated', (data) => {
    console.log('👤 Профиль обновлён:', data);
    
    const userItem = document.querySelector(`[data-username="${data.username}"]`);
    if (userItem) {
      const avatar = userItem.querySelector('.user-avatar');
      if (avatar) {
        avatar.textContent = data.avatar;
      }
    }
    
    if (currentChat && currentChat.username === data.username) {
      chatAvatar.textContent = data.avatar;
      currentChat.avatar = data.avatar;
    }
  });

  socket.on('group-created', (group) => {
    console.log('✅ Группа создана:', group);
    
    const groupItem = document.createElement('div');
    groupItem.className = 'group-item';
    groupItem.dataset.groupId = group.id;
    groupItem.innerHTML = `
      <div class="group-avatar">👥</div>
      <div class="group-info">
        <h4>${group.name}</h4>
        <p>${group.member_count} участников</p>
      </div>
    `;
    groupItem.addEventListener('click', () => openGroupChat(group));
    groupsList.appendChild(groupItem);
    
    document.querySelector('[data-tab="groups"]').click();
  });

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.add('hidden');
      }
    });
  });

  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().then(permission => {
      console.log('🔔 Разрешение на уведомления:', permission);
    });
  }

  window.addEventListener('beforeunload', (e) => {
    if (isCallActive) {
      e.preventDefault();
      e.returnValue = 'У вас активный звонок. Вы уверены, что хотите выйти?';
      return e.returnValue;
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      document.getElementById('search-input').focus();
    }
    
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.add('hidden');
      });
      emojiPicker.classList.add('hidden');
    }
    
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      createGroupBtn.click();
    }
    
    if ((e.ctrlKey || e.metaKey) && e.key === ',') {
      e.preventDefault();
      settingsBtn.click();
    }
  });

  console.log('✅ Renderer.js полностью загружен и инициализирован');
  console.log('📊 Информация о приложении:');
  console.log('  - Socket ID:', socket.id);
  console.log('  - Тема:', currentTheme);
  console.log('  - Аватар:', selectedAvatar);
  console.log('  - Шумоподавление:', noiseReductionEnabled);
  console.log('  - Горячая клавиша микрофона:', micHotkey);

  window.addEventListener('beforeunload', () => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
    }
    if (peerConnection) {
      peerConnection.close();
    }
    socket.disconnect();
    console.log('🧹 Ресурсы очищены перед закрытием');
  });

  console.log('🎉 Приложение готово к работе!');
  
});

window.getAppInfo = () => {
  return {
    currentUser,
    currentChat,
    currentChatType,
    isCallActive,
    socketId: socket.id,
    theme: currentTheme
  };
};

window.clearLocalStorage = () => {
  localStorage.clear();
  console.log('🧹 LocalStorage очищен');
};

console.log('💡 Подсказка: используй window.getAppInfo() для информации о приложении');
console.log('💡 Подсказка: используй window.clearLocalStorage() для очистки настроек');