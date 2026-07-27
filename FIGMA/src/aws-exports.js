// aws-exports.js
// Điền các thông tin bạn lấy được từ AWS Console vào đây

const awsmobile = {
    // 1. Vùng (Region) của bạn, ví dụ: 'us-east-1', 'ap-southeast-1'
    aws_project_region: 'us-east-1',

    // 2. Cognito Identity Pool ID
    aws_cognito_identity_pool_id: 'us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',

    // 3. AWS IoT Core Endpoint (lấy từ phần Settings của IoT Core)
    aws_iot_endpoint: 'xxxxxxxxxxxxxx-ats.iot.us-east-1.amazonaws.com',
    
    // AWS Cognito Region (thường giống với aws_project_region)
    aws_cognito_region: 'us-east-1',

    // 4. Cognito User Pool ID (dùng cho Đăng nhập/Đăng ký)
    aws_user_pools_id: 'us-east-1_BxfJBeAK3',

    // 5. App Client ID (nằm trong User Pool)
    aws_user_pools_web_client_id: '5qttacs1pakhehu54mf98k8g1g',

    // 6. OAuth Configuration (Cho Google / GitHub Sign-in)
    oauth: {
        domain: 'us-east-1bxfjbeak3.auth.us-east-1.amazoncognito.com',
        scope: ['email', 'profile', 'openid'],
        redirectSignIn: 'http://localhost:5174/', // Sau khi đẩy lên mạng, đổi thành link Amplify
        redirectSignOut: 'http://localhost:5174/',
        responseType: 'code' // Có thể đổi thành 'token' tùy cấu hình Cognito
    }
};

export default awsmobile;
