import axios from "axios"
const instance = axios.create({
    baseURL: process.env.REACT_APP_API_URL || "/api"
})
// Token hết hạn / không hợp lệ -> đăng xuất
instance.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && localStorage.getItem("authToken")) {
            localStorage.removeItem("authToken")
            window.location.href = "/login"
        }
        return Promise.reject(error)
    }
)
export default instance
