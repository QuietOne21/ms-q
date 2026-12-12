import { Link } from 'react-router-dom';
import './RestaurantCard.css';

export default function RestaurantCard({ restaurant }) {
    const { id, name, cusine_type, address, reservation_fee } = restaurant;
    const fee = Number(reservation_fee);

    return (
        <article className='card'>

            <div className='card-img'>
                <span>{name}</span>
            </div>

            <div className='card-body'>
                <h2>{name}</h2>
                {cusine_type && <p className='muted'>{cusine_type}</p>}
                {address && <p className='muted'>{address}</p>}
                <p className='muted'>
                    {fee > 0 ? `Reservation fee: R ${fee.toFixed(2)}` : 'No reservation' }
                </p>

                <Link className='btn card-btn' to={`/restaurants/${id}`}> Book a table</Link>
            </div>
        </article>
    );
}