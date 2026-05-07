(function (global) {
  'use strict';

  var CURRENT_USER_KEY = 'mosabaqat_current_user_uid';
  var GUEST_UID = (function () {
    try {
      var guestId = localStorage.getItem('mosabaqat_guest_id');
      if (!guestId) {
        guestId = 'guest_' + Math.random().toString(36).slice(2) + '_' + Date.now();
        localStorage.setItem('mosabaqat_guest_id', guestId);
      }
      return guestId;
    } catch (e) {
      return 'guest_default';
    }
  })();

  function getCurrentUserId() {
    try {
      var saved = localStorage.getItem(CURRENT_USER_KEY);
      if (saved) {
        return saved;
      }
    } catch (e) {}
    return GUEST_UID;
  }

  function setCurrentUserId(uid) {
    try {
      if (uid) {
        localStorage.setItem(CURRENT_USER_KEY, uid);
      } else {
        localStorage.removeItem(CURRENT_USER_KEY);
      }
    } catch (e) {}
  }

  global.getCurrentUserId = getCurrentUserId;
  global.setCurrentUserId = setCurrentUserId;

  global.getUserPrefixedKey = function (baseKey) {
    var uid = getCurrentUserId();
    return uid + '__' + baseKey;
  };

  global.withUserKey = function (baseKey) {
    return getUserPrefixedKey(baseKey);
  };

  // User-scoped localStorage wrapper
  global.UserLocalStorage = {
    getItem: function (key) {
      return localStorage.getItem(getUserPrefixedKey(key));
    },
    setItem: function (key, value) {
      return localStorage.setItem(getUserPrefixedKey(key), value);
    },
    removeItem: function (key) {
      return localStorage.removeItem(getUserPrefixedKey(key));
    },
    getRawKey: function (key) {
      return getUserPrefixedKey(key);
    }
  };
})(window);
